/**
 * Sign-in throttling (FR-04, TD-08). Failed sign-ins are counted in memory per (lower-cased email,
 * IP) pair and per IP, so guessing is slow and no stranger can lock an owner out from their own IP.
 * The counts reset on restart (R3) and hold for one app process only (TD-01).
 *
 * Attempts from one IP run one after another: a sign-in awaits password verification between
 * reading the counts and recording its failure, so a burst of concurrent guesses would otherwise
 * all pass the check before any failure counts. At most `QUEUE_RULE.limit` attempts from one IP
 * wait behind the one in progress, and none waits longer than `QUEUE_RULE.waitMs` for its turn, so
 * a flood or a password check that never settles cannot hold requests in memory without end.
 */

import { isIP } from 'node:net';
import { normalEmail } from './email';

export interface ThrottleRule {
	/** This many failures inside `windowMs` block the key. */
	limit: number;
	windowMs: number;
	blockMs: number;
}

export const MINUTE_MS = 60_000;

/** 5 failures in 15 minutes block one (account, IP) pair for 15 minutes (FR-04). */
export const PAIR_RULE: ThrottleRule = {
	limit: 5,
	windowMs: 15 * MINUTE_MS,
	blockMs: 15 * MINUTE_MS
};
/** 20 failed sign-ins in 15 minutes from one IP block that IP for 15 minutes (FR-04, OQ-21). */
export const IP_RULE: ThrottleRule = {
	limit: 20,
	windowMs: 15 * MINUTE_MS,
	blockMs: 15 * MINUTE_MS
};

export interface QueueRule {
	/** This many attempts from one IP may wait behind the one in progress. */
	limit: number;
	/** An attempt that waits this long for its turn is turned away. */
	waitMs: number;
}

/** 10 attempts from one IP may wait behind the one in progress, each for up to 30 seconds (FR-04, #45). */
export const QUEUE_RULE: QueueRule = { limit: 10, waitMs: 30_000 };

/** One key's failures inside the window, oldest first, and when its block ends (0: none). */
export interface Count {
	failures: number[];
	blockedUntil: number;
}

/** Failure counts for one kind of key under one rule. */
class Counter {
	private readonly counts = new Map<string, Count>();

	constructor(private readonly rule: ThrottleRule) {}

	/** The end of the key's block in ms, or 0 when it is not blocked at `now`. */
	blockEnd(key: string, now: number): number {
		const until = this.counts.get(key)?.blockedUntil ?? 0;
		return until > now ? until : 0;
	}

	/** Records a failure. The failure that reaches the limit starts a block and clears the count. */
	fail(key: string, now: number): void {
		const count = this.counts.get(key) ?? { failures: [], blockedUntil: 0 };
		count.failures = [...count.failures.filter((at) => at > now - this.rule.windowMs), now];
		if (count.failures.length >= this.rule.limit) {
			count.failures = [];
			count.blockedUntil = now + this.rule.blockMs;
		}
		this.counts.set(key, count);
	}

	/** Forgets keys with no block and no failure left inside the window, so memory stays bounded. */
	prune(now: number): void {
		for (const [key, { failures, blockedUntil }] of this.counts) {
			if (blockedUntil <= now && failures.every((at) => at <= now - this.rule.windowMs)) {
				this.counts.delete(key);
			}
		}
	}

	/** A copy of every key's count. */
	snapshot(): Record<string, Count> {
		return structuredClone(Object.fromEntries(this.counts));
	}
}

/**
 * The key that groups an IP's attempts in the queue, its failures in the per-IP count and its
 * pairs. An IPv6 client usually holds a whole /64, so an IPv6 address counts as its /64 network,
 * written as `2001:db8:1:2::/64` however the address is spelled. An IPv4-mapped IPv6 address
 * (`::ffff:192.0.2.1`) counts as its IPv4 address. An IPv4 address, or anything that is not an IP
 * address, is its own key.
 */
export function ipKey(ip: string): string {
	const [address] = ip.split('%');
	if (isIP(address) !== 6) return ip;
	const groups = ipv6Groups(address);
	if (groups.slice(0, 5).every((group) => group === 0) && groups[5] === 0xffff) {
		return [groups[6] >> 8, groups[6] & 0xff, groups[7] >> 8, groups[7] & 0xff].join('.');
	}
	return `${groups
		.slice(0, 4)
		.map((group) => group.toString(16))
		.join(':')}::/64`;
}

/** The eight 16-bit groups of an address that `isIP` reads as IPv6, without a zone id. */
function ipv6Groups(address: string): number[] {
	const groupsOf = (part: string) =>
		part === ''
			? []
			: part.split(':').flatMap((word) => {
					if (!word.includes('.')) return [parseInt(word, 16)];
					const [a, b, c, d] = word.split('.').map(Number);
					return [(a << 8) | b, (c << 8) | d];
				});
	const [head, tail] = address.split('::');
	if (tail === undefined) return groupsOf(head);
	const [left, right] = [groupsOf(head), groupsOf(tail)];
	return [...left, ...Array<number>(8 - left.length - right.length).fill(0), ...right];
}

/** The key of one (account, IP) pair: the lower-cased email and the IP's `ipKey`. */
export const pairKey = (email: string, ip: string) => `${normalEmail(email)} ${ipKey(ip)}`;

export type ThrottledAnswer<T> =
	| { kind: 'signed-in'; value: T }
	| { kind: 'refused' }
	| { kind: 'throttled'; waitMinutes: number };

const waitMinutes = (until: number, now: number) => Math.ceil((until - now) / MINUTE_MS);

/** The answer to an attempt the queue turns away: the throttled refusal with a wait of 1 minute. */
const QUEUE_REFUSAL = { kind: 'throttled', waitMinutes: 1 } as const;

/** Starts a timer that calls `fire` after `ms`, and returns what cancels it. */
export type StartTimer = (ms: number, fire: () => void) => () => void;

const startRealTimer: StartTimer = (ms, fire) => {
	const timer = setTimeout(fire, ms);
	return () => clearTimeout(timer);
};

/** The attempts from one IP that wait for the one in progress, oldest first. */
type Lane = (() => void)[];

export class SignInThrottle {
	private readonly pairs = new Counter(PAIR_RULE);
	private readonly ips = new Counter(IP_RULE);
	/** An IP has a lane while one of its attempts is in progress. */
	private readonly lanes = new Map<string, Lane>();

	constructor(
		private readonly queueRule: QueueRule = QUEUE_RULE,
		private readonly startTimer: StartTimer = startRealTimer
	) {}

	/**
	 * Runs `signIn` unless the pair or the IP is blocked, and counts it as a failure when it returns
	 * null. A blocked attempt never reaches `signIn`, so the right password is refused too, and it
	 * does not count. The failure that starts a block is answered as throttled. An error from
	 * `signIn` counts as nothing. An attempt the queue turns away, because it is full or the wait ran
	 * out, is answered as throttled for 1 minute, never reaches `signIn` and counts nothing.
	 */
	attempt<T>(
		email: string,
		ip: string,
		now: Date,
		signIn: () => Promise<T | null>
	): Promise<ThrottledAnswer<T>> {
		const key = ipKey(ip);
		const decide = () => this.decide(pairKey(email, ip), key, now.getTime(), signIn);
		const lane = this.lanes.get(key);
		if (!lane) {
			this.lanes.set(key, []);
			return this.turn(key, decide);
		}
		if (lane.length >= this.queueRule.limit) return Promise.resolve(QUEUE_REFUSAL);
		const started = new Promise<boolean>((resolve) => {
			const start = () => {
				cancel();
				resolve(true);
			};
			const cancel = this.startTimer(this.queueRule.waitMs, () => {
				lane.splice(lane.indexOf(start), 1);
				resolve(false);
			});
			lane.push(start);
		});
		return started.then((ok) => (ok ? this.turn(key, decide) : QUEUE_REFUSAL));
	}

	/** Runs an attempt whose turn it is, then starts the next waiting one or closes the lane. */
	private turn<T>(key: string, decide: () => Promise<T>): Promise<T> {
		const run = decide();
		const next = () => {
			const start = this.lanes.get(key)!.shift();
			if (start) start();
			else this.lanes.delete(key);
		};
		run.then(next, next);
		return run;
	}

	private async decide<T>(
		pair: string,
		ip: string,
		now: number,
		signIn: () => Promise<T | null>
	): Promise<ThrottledAnswer<T>> {
		this.pairs.prune(now);
		this.ips.prune(now);
		const blocked = this.blockEnd(pair, ip, now);
		if (blocked) return { kind: 'throttled', waitMinutes: waitMinutes(blocked, now) };

		const value = await signIn();
		if (value !== null) return { kind: 'signed-in', value };
		this.pairs.fail(pair, now);
		this.ips.fail(ip, now);
		const started = this.blockEnd(pair, ip, now);
		return started
			? { kind: 'throttled', waitMinutes: waitMinutes(started, now) }
			: { kind: 'refused' };
	}

	/** The later end of the pair's and the IP's blocks, or 0 when neither is blocked at `now`. */
	private blockEnd(pair: string, ip: string, now: number): number {
		return Math.max(this.pairs.blockEnd(pair, now), this.ips.blockEnd(ip, now));
	}

	/** A copy of every pair's and IP's count, keyed by `pairKey` and by `ipKey`, for the schedule check. */
	counts(): { pairs: Record<string, Count>; ips: Record<string, Count> } {
		return { pairs: this.pairs.snapshot(), ips: this.ips.snapshot() };
	}
}

/** The app's one throttle. */
export const signInThrottle = new SignInThrottle();

/**
 * Sign-in throttling (FR-04, TD-08). Failed sign-ins are counted in memory per (lower-cased email,
 * IP) pair and per IP, so guessing is slow and no stranger can lock an owner out from their own IP.
 * The counts reset on restart (R3) and hold for one app process only (TD-01).
 *
 * Attempts from one IP run one after another: a sign-in awaits password verification between
 * reading the counts and recording its failure, so a burst of concurrent guesses would otherwise
 * all pass the check before any failure counts.
 */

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

/** The key of one (account, IP) pair: the lower-cased email and the IP. */
export const pairKey = (email: string, ip: string) => `${normalEmail(email)} ${ip}`;

export type ThrottledAnswer<T> =
	| { kind: 'signed-in'; value: T }
	| { kind: 'refused' }
	| { kind: 'throttled'; waitMinutes: number };

const waitMinutes = (until: number, now: number) => Math.ceil((until - now) / MINUTE_MS);

export class SignInThrottle {
	private readonly pairs = new Counter(PAIR_RULE);
	private readonly ips = new Counter(IP_RULE);
	/** The last attempt queued for each IP. */
	private readonly queues = new Map<string, Promise<unknown>>();

	/**
	 * Runs `signIn` unless the pair or the IP is blocked, and counts it as a failure when it returns
	 * null. A blocked attempt never reaches `signIn`, so the right password is refused too, and it
	 * does not count. The failure that starts a block is answered as throttled. An error from
	 * `signIn` counts as nothing.
	 */
	attempt<T>(
		email: string,
		ip: string,
		now: Date,
		signIn: () => Promise<T | null>
	): Promise<ThrottledAnswer<T>> {
		const run = (this.queues.get(ip) ?? Promise.resolve()).then(() =>
			this.decide(pairKey(email, ip), ip, now.getTime(), signIn)
		);
		const tail = run.then(
			() => {},
			() => {}
		);
		this.queues.set(ip, tail);
		void tail.then(() => {
			if (this.queues.get(ip) === tail) this.queues.delete(ip);
		});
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

	/** A copy of every pair's and IP's count, keyed by `pairKey` and by IP, for the schedule check. */
	counts(): { pairs: Record<string, Count>; ips: Record<string, Count> } {
		return { pairs: this.pairs.snapshot(), ips: this.ips.snapshot() };
	}
}

/** The app's one throttle. */
export const signInThrottle = new SignInThrottle();

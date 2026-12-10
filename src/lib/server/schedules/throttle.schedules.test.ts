/**
 * Every order in which up to four concurrent sign-ins can reach the in-memory throttle (FR-04,
 * TD-08), with every password verification either answering or failing and, where a scenario says
 * so, the 30-second queue wait running out between them. The verification is the one awaited
 * outside call between reading the counts and recording a failure. See
 * `.claude/skills/store-schedules/SKILL.md`.
 */
import { describe, expect, it } from 'vitest';
import {
	IP_RULE,
	ipKey,
	MINUTE_MS,
	pairKey,
	PAIR_RULE,
	QUEUE_RULE,
	SignInThrottle,
	type Count,
	type StartTimer,
	type ThrottledAnswer
} from '../sign-in-throttle';
import {
	exploreSchedules,
	Gates,
	straightRun,
	type Op,
	type Outcome,
	type Scenario,
	type ScheduleRun,
	type Settled,
	type StraightRun
} from './explore';

const gates = new Gates();

const T = new Date('2026-03-01T02:00:00.000Z').getTime();
const at = (ms: number) => new Date(T + ms);
const RIGHT = 'kp4-ralu-9xw';
const WRONG = 'kp4-ralu-9xwx';
const MALEE = 'malee.r@sso-test.example';
const A = '198.51.100.7';
const B = '203.0.113.9';
/** Spellings of addresses in one IPv6 /64, which count as one IP. */
const NET = [
	'2001:db8:1:2::5',
	'2001:DB8:1:2:0:0:0:9',
	'2001:0db8:0001:0002:ffff::1',
	'2001:db8:1:2::77'
];
/** An address in the /64 next to NET's. */
const OTHER_NET = '2001:db8:1:3::5';
/** IP A spelled as an IPv4-mapped IPv6 address. */
const MAPPED_A = '::FFFF:198.51.100.7';

interface Seen {
	counts: { pairs: Record<string, Count>; ips: Record<string, Count> };
	/** The ops that reached password verification. */
	verified: number[];
	/** The ops that have their answer. */
	finished: number[];
	/** How many queue wait timers are running. */
	timers: number;
}

let throttle = new SignInThrottle();
let verified = new Set<number>();
let finished = new Set<number>();

/** The queue's wait timers, which run out only when a scenario's `WAIT_RUNS_OUT` step runs. */
let timers = new Set<{ ms: number; fire: () => void }>();
const startTimer: StartTimer = (ms, fire) => {
	const timer = { ms, fire };
	timers.add(timer);
	return () => timers.delete(timer);
};
const PASSED_MS = 30_000;

/** The password check of a sign-in: one user, MALEE, whose password is RIGHT. */
const verify = gates.gate(async (email: string, password: string) =>
	email.toLowerCase() === MALEE && password === RIGHT ? 'session' : null
);

interface Attempt {
	email: string;
	password: string;
	ip: string;
	now: Date;
}

/** A step in which 30 seconds pass: every attempt waiting in a queue by then is turned away. */
const WAIT_RUNS_OUT = 'the queue wait runs out';
type Step = Attempt | typeof WAIT_RUNS_OUT;

const isAttempt = (step: Step): step is Attempt => step !== WAIT_RUNS_OUT;

/** The `ipKey` of an attempt op: the IP its queue and counts are keyed by. */
const keyOf = (spec: Spec, op: number) => ipKey((spec.ops[op] as Attempt).ip);

const attemptOp = (op: number, { email, password, ip, now }: Attempt): Op => ({
	label: `${email} ${password === RIGHT ? 'right' : 'wrong'} from ${ip} at ${(now.getTime() - T) / 1000}s`,
	run: async () => {
		try {
			return await throttle.attempt(email, ip, now, async () => {
				verified.add(op);
				return verify(email, password);
			});
		} finally {
			finished.add(op);
		}
	}
});

const waitOp = (op: number): Op => ({
	label: `${PASSED_MS / 1000} seconds pass`,
	run: async () => {
		for (const timer of [...timers]) {
			if (timer.ms > PASSED_MS) continue;
			timers.delete(timer);
			timer.fire();
		}
		finished.add(op);
		return WAIT_RUNS_OUT;
	}
});

type Answer = ThrottledAnswer<string>['kind'] | `throttled ${number}` | typeof WAIT_RUNS_OUT;

interface Spec {
	name: string;
	/** Failures recorded one at a time before the ops start. */
	earlier: Attempt[];
	ops: Step[];
	/** How many attempts from one IP may wait; `QUEUE_RULE.limit` unless named. */
	queueLimit?: number;
	/** The answers in the one-at-a-time run in the listed order, the spec this check holds. */
	inOrder: Answer[];
	schedules: number;
	/** How many of those schedules have an attempt the queue turns away. */
	turnedAway: number;
}

const wrongs = (count: number, attempt: (i: number) => Omit<Attempt, 'password'>): Attempt[] =>
	Array.from({ length: count }, (_, i) => ({ ...attempt(i), password: WRONG }));

const SPECS: Spec[] = [
	{
		name: 'three wrong passwords for a pair with three failures',
		earlier: wrongs(3, (i) => ({ email: MALEE, ip: A, now: at((i - 3) * MINUTE_MS) })),
		ops: wrongs(3, () => ({ email: MALEE, ip: A, now: at(0) })),
		inOrder: ['refused', 'throttled 15', 'throttled 15'],
		schedules: 210,
		turnedAway: 0
	},
	{
		name: 'the fifth failure from IP A while the same account signs in from IP B',
		earlier: wrongs(4, (i) => ({ email: MALEE, ip: A, now: at((i - 4) * MINUTE_MS) })),
		ops: [
			{ email: MALEE, password: WRONG, ip: A, now: at(0) },
			{ email: MALEE.toUpperCase(), password: RIGHT, ip: B, now: at(0) },
			{ email: MALEE, password: WRONG, ip: B, now: at(0) }
		],
		inOrder: ['throttled 15', 'signed-in', 'refused'],
		schedules: 480,
		turnedAway: 0
	},
	{
		name: 'one IP crosses 20 failures across accounts',
		earlier: wrongs(18, (i) => ({
			email: `guess${i}@sso-test.example`,
			ip: A,
			now: at(-MINUTE_MS)
		})),
		ops: [
			{ email: 'x@sso-test.example', password: WRONG, ip: A, now: at(0) },
			{ email: 'y@sso-test.example', password: WRONG, ip: A, now: at(0) },
			{ email: MALEE, password: RIGHT, ip: A, now: at(0) }
		],
		inOrder: ['refused', 'throttled 15', 'throttled 15'],
		schedules: 230,
		turnedAway: 0
	},
	{
		name: 'the right password just before and at the end of a block',
		earlier: wrongs(5, () => ({ email: MALEE, ip: A, now: at(-15 * MINUTE_MS) })),
		ops: [
			{ email: MALEE, password: RIGHT, ip: A, now: at(-1) },
			{ email: MALEE, password: RIGHT, ip: A, now: at(0) },
			{ email: MALEE, password: WRONG, ip: A, now: at(0) }
		],
		inOrder: ['throttled 1', 'signed-in', 'refused'],
		schedules: 176,
		turnedAway: 0
	},
	{
		name: 'a full queue on IP A while IP B signs in',
		earlier: [],
		queueLimit: 1,
		ops: [
			{ email: 'x@sso-test.example', password: WRONG, ip: A, now: at(0) },
			{ email: 'y@sso-test.example', password: WRONG, ip: A, now: at(0) },
			{ email: 'z@sso-test.example', password: WRONG, ip: A, now: at(0) },
			{ email: MALEE, password: RIGHT, ip: B, now: at(0) }
		],
		inOrder: ['refused', 'refused', 'refused', 'signed-in'],
		schedules: 11760,
		turnedAway: 1008
	},
	{
		name: 'the wait runs out behind a password check on IP A',
		earlier: [],
		ops: [
			{ email: 'x@sso-test.example', password: WRONG, ip: A, now: at(0) },
			{ email: 'y@sso-test.example', password: WRONG, ip: A, now: at(0) },
			WAIT_RUNS_OUT,
			{ email: MALEE, password: RIGHT, ip: A, now: at(0) }
		],
		inOrder: ['refused', 'refused', WAIT_RUNS_OUT, 'signed-in'],
		schedules: 1476,
		turnedAway: 132
	},
	{
		name: 'three wrong passwords from three addresses in one IPv6 /64 for a pair with three failures',
		earlier: wrongs(3, (i) => ({ email: MALEE, ip: NET[0], now: at((i - 3) * MINUTE_MS) })),
		ops: wrongs(3, (i) => ({ email: MALEE, ip: NET[i + 1], now: at(0) })),
		inOrder: ['refused', 'throttled 15', 'throttled 15'],
		schedules: 210,
		turnedAway: 0
	},
	{
		name: 'the fifth failure from one IPv6 /64 while the same account signs in from the next /64',
		earlier: wrongs(4, (i) => ({ email: MALEE, ip: NET[i], now: at((i - 4) * MINUTE_MS) })),
		ops: [
			{ email: MALEE, password: WRONG, ip: NET[3], now: at(0) },
			{ email: MALEE.toUpperCase(), password: RIGHT, ip: OTHER_NET, now: at(0) },
			{ email: MALEE, password: WRONG, ip: OTHER_NET, now: at(0) }
		],
		inOrder: ['throttled 15', 'signed-in', 'refused'],
		schedules: 480,
		turnedAway: 0
	},
	{
		name: 'IP A and its IPv4-mapped spelling cross 20 failures across accounts',
		earlier: wrongs(18, (i) => ({
			email: `guess${i}@sso-test.example`,
			ip: i % 2 ? A : MAPPED_A,
			now: at(-MINUTE_MS)
		})),
		ops: [
			{ email: 'x@sso-test.example', password: WRONG, ip: MAPPED_A, now: at(0) },
			{ email: 'y@sso-test.example', password: WRONG, ip: A, now: at(0) },
			{ email: MALEE, password: RIGHT, ip: MAPPED_A, now: at(0) }
		],
		inOrder: ['refused', 'throttled 15', 'throttled 15'],
		schedules: 230,
		turnedAway: 0
	}
];

const scenarioOf = (spec: Spec): Scenario<Seen> => ({
	name: spec.name,
	ops: spec.ops.map((step, op) => (isAttempt(step) ? attemptOp(op, step) : waitOp(op))),
	reset: async () => {
		timers = new Set();
		throttle = new SignInThrottle(
			{ ...QUEUE_RULE, limit: spec.queueLimit ?? QUEUE_RULE.limit },
			startTimer
		);
		for (const { email, ip, now } of spec.earlier) {
			await throttle.attempt(email, ip, now, async () => null);
		}
		verified = new Set();
		finished = new Set();
	},
	observe: async () => ({
		counts: throttle.counts(),
		verified: [...verified].sort(),
		finished: [...finished].sort(),
		timers: timers.size
	})
});

const answerOf = (settled: Settled): Answer | Settled => {
	if (settled.status !== 'ok') return settled;
	if (settled.value === WAIT_RUNS_OUT) return WAIT_RUNS_OUT;
	const answer = settled.value as ThrottledAnswer<string>;
	return answer.kind === 'throttled' ? `throttled ${answer.waitMinutes}` : answer.kind;
};

const explain = (ops: Op[], run: ScheduleRun<Seen>) =>
	run.schedule
		.map((c) =>
			c.kind === 'call'
				? `call "${ops[c.op].label}"`
				: `verification of "${ops[c.op].label}" ${c.outcome === 'ok' ? 'answers' : 'fails'}`
		)
		.join(' -> ');

/**
 * The counts as they stand at `now`: failures inside the window and a block not yet ended. An
 * attempt forgets the keys that are empty by then, which this view hides.
 */
const live = ({ counts }: Seen, now: Date) => {
	const t = now.getTime();
	const view = (counts: Record<string, Count>, windowMs: number) =>
		Object.fromEntries(
			Object.entries(counts)
				.map(([key, { failures, blockedUntil }]): [string, Count] => [
					key,
					{
						failures: failures.filter((failed) => failed > t - windowMs),
						blockedUntil: blockedUntil > t ? blockedUntil : 0
					}
				])
				.filter(([, count]) => count.failures.length > 0 || count.blockedUntil > 0)
		);
	return { pairs: view(counts.pairs, PAIR_RULE.windowMs), ips: view(counts.ips, IP_RULE.windowMs) };
};

const isBlocked = (seen: Seen, { email, ip, now }: Attempt) => {
	const { pairs, ips } = live(seen, now);
	return [pairs[pairKey(email, ip)], ips[ipKey(ip)]].some((count) => count?.blockedUntil);
};

/** What must hold when the ops run one at a time. */
function checkStraight(
	spec: Spec,
	ops: Op[],
	straight: StraightRun<Seen>,
	outcomes: ReadonlyMap<number, Outcome>
) {
	if (
		straight.order.length === ops.length &&
		straight.order.every((op, i) => op === i && outcomes.get(op) !== 'fail')
	) {
		expect(straight.results.map(answerOf), `the answers FR-04 gives in order`).toEqual(
			spec.inOrder
		);
	}
	straight.order.forEach((op, i) => {
		const attempt = spec.ops[op];
		if (!isAttempt(attempt)) return;
		const label = `"${ops[op].label}"`;
		const [before, after] = [straight.before[i], straight.after[i]];
		const answer = answerOf(straight.results[op]);
		const reached = after.verified.includes(op);
		if (answer === 'refused') {
			expect(reached, `${label} was refused after verification`).toBe(true);
		} else if (typeof answer === 'string' && answer.startsWith('throttled')) {
			if (reached) {
				expect(
					[isBlocked(before, attempt), isBlocked(after, attempt)],
					`${label} reached verification only when not blocked, and its failure started the block`
				).toEqual([false, true]);
			} else {
				expect(isBlocked(before, attempt), `${label} was refused for a block it found`).toBe(true);
				expect(live(after, attempt.now), `${label} refused for a block counts nothing`).toEqual(
					live(before, attempt.now)
				);
			}
		} else {
			expect(
				live(after, attempt.now),
				`${label} answered ${JSON.stringify(answer)} and counts nothing`
			).toEqual(live(before, attempt.now));
		}
	});
}

/**
 * The attempts the queue must turn away in this run: one that arrives while `queueLimit` attempts
 * from its IP wait behind the one held in its password check, and every attempt still waiting when
 * the wait runs out. Between two steps nothing runs, so an attempt that is called, not finished and
 * not held in its check is waiting.
 */
function queueRefusals(spec: Spec, run: ScheduleRun<Seen>): Set<number> {
	const refused = new Set<number>();
	run.schedule.forEach((choice, step) => {
		if (choice.kind !== 'call') return;
		const waiting = waitingBefore(run, step);
		const current = spec.ops[choice.op];
		if (!isAttempt(current)) {
			for (const op of waiting) refused.add(op);
		} else {
			const sameIp = waiting.filter((op) => keyOf(spec, op) === ipKey(current.ip));
			if (sameIp.length >= (spec.queueLimit ?? QUEUE_RULE.limit)) refused.add(choice.op);
		}
	});
	return refused;
}

/** The ops waiting in a queue just before `step`: called, not finished and not held in a check. */
function waitingBefore(run: ScheduleRun<Seen>, step: number): number[] {
	const prior = step === 0 ? null : run.quiets[step - 1];
	return run.schedule
		.slice(0, step)
		.flatMap((choice) => (choice.kind === 'call' ? [choice.op] : []))
		.filter((op) => !prior?.seen.finished.includes(op) && !prior?.held.includes(op));
}

function checkSchedule(
	ops: Op[],
	spec: Spec,
	run: ScheduleRun<Seen>,
	refused: Set<number>,
	straight: StraightRun<Seen>
) {
	const where = explain(ops, run);
	run.quiets.forEach(({ held }, step) => {
		const ips = held.map((op) => keyOf(spec, op));
		expect(
			new Set(ips).size,
			`one verification at a time per IP, after step ${step + 1} of: ${where}`
		).toBe(ips.length);
	});
	run.quiets.forEach(({ seen }, step) => {
		expect(
			seen.timers,
			`one wait timer per waiting attempt, after step ${step + 1} of: ${where}`
		).toBe(waitingBefore(run, step + 1).length);
	});
	const pending = run.results.flatMap((r, op) => (r.status === 'pending' ? [ops[op].label] : []));
	expect(pending, `every attempt finished in: ${where}`).toEqual([]);
	const end = run.quiets.at(-1)!.seen;
	const turnedAway = [...refused].map((op) => ({
		answer: answerOf(run.results[op]),
		verified: end.verified.includes(op)
	}));
	expect(
		turnedAway,
		`an attempt the queue turns away is throttled for 1 minute before verification, in: ${where}`
	).toEqual(turnedAway.map(() => ({ answer: 'throttled 1', verified: false })));
	const answered = (results: Settled[]) =>
		results.map((result, op) => (refused.has(op) ? 'turned away' : answerOf(result)));
	expect(
		answered(run.results),
		`each attempt the queue lets in got the answer it gets one at a time, in: ${where}`
	).toEqual(answered(straight.results));
	const attempts = spec.ops.filter(isAttempt);
	const last = new Date(Math.max(...attempts.map((attempt) => attempt.now.getTime())));
	expect(live(end, last), `counts and blocks end as one at a time, in: ${where}`).toEqual(
		live(straight.after.at(-1)!, last)
	);
	expect(
		end.verified,
		`the same attempts reached verification as one at a time, in: ${where}`
	).toEqual(straight.after.at(-1)!.verified);
}

describe('sign-in throttle under every schedule (FR-04)', () => {
	for (const spec of SPECS) {
		it(spec.name, { timeout: 30_000 }, async () => {
			const scenario = scenarioOf(spec);
			const straights = new Map<string, StraightRun<Seen>>();
			let mostHeld = 0;
			let turnedAway = 0;
			const count = await exploreSchedules(scenario, gates, async (run) => {
				const refused = queueRefusals(spec, run);
				if (refused.size > 0) turnedAway += 1;
				const order = run.callOrder.filter((op) => !refused.has(op));
				const key = `${order.join()}|${[...run.outcomes].sort().join()}`;
				let straight = straights.get(key);
				if (!straight) {
					straight = await straightRun(scenario, gates, order, run.outcomes);
					checkStraight(spec, scenario.ops, straight, run.outcomes);
					straights.set(key, straight);
				}
				mostHeld = Math.max(mostHeld, ...run.quiets.map((q) => q.held.length));
				checkSchedule(scenario.ops, spec, run, refused, straight);
			});
			console.log(
				`${spec.name}: ${count} schedules, up to ${mostHeld} verifications held at once, ${turnedAway} with an attempt turned away`
			);
			expect(count, 'schedules explored').toBe(spec.schedules);
			expect(turnedAway, 'schedules with an attempt the queue turns away').toBe(spec.turnedAway);
		});
	}
});

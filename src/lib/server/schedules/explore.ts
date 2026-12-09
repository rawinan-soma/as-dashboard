/**
 * Runs real store code under every schedule up to a bound. JavaScript runs one thing at a time, so
 * the only freedom in the order of events is when each request calls a store and when each awaited
 * outside call (the audit append) finishes, and whether it fails. The explorer holds every outside
 * call that goes through `gate`, then tries every order of calls and settlements, replaying each
 * schedule from a fresh store. Everything else runs to quiet between two events.
 */
import { AsyncLocalStorage } from 'node:async_hooks';

export type Outcome = 'ok' | 'fail';

export type Choice =
	{ kind: 'call'; op: number } | { kind: 'settle'; op: number; outcome: Outcome };

export type Settled =
	{ status: 'pending' } | { status: 'ok'; value: unknown } | { status: 'error'; message: string };

export class AppendFailed extends Error {
	constructor() {
		super('append failed');
	}
}

interface Held {
	op: number;
	resolve: () => void;
	reject: (error: Error) => void;
}

/** Owns the outside calls of one exploration. */
export class Gates {
	private readonly current = new AsyncLocalStorage<number>();
	held: Held[] = [];
	/** Set for a straight run: settle every outside call at once with these outcomes. */
	auto: ReadonlyMap<number, Outcome> | null = null;

	/** Wraps an outside call so the explorer decides when it finishes and whether it fails. */
	gate<A extends unknown[], R>(call: (...args: A) => Promise<R>): (...args: A) => Promise<R> {
		return async (...args) => {
			const op = this.current.getStore();
			if (op === undefined) throw new Error('an outside call ran outside any explored op');
			if (this.auto) {
				if (this.auto.get(op) === 'fail') throw new AppendFailed();
			} else {
				await new Promise<void>((resolve, reject) => this.held.push({ op, resolve, reject }));
			}
			return call(...args);
		};
	}

	start<T>(op: number, run: () => Promise<T>): Promise<T> {
		return this.current.run(op, run);
	}

	clear(): void {
		this.held = [];
		this.auto = null;
	}
}

export interface Op {
	label: string;
	run: () => Promise<unknown>;
}

export interface Scenario<S> {
	name: string;
	ops: Op[];
	/** Puts every store back to its seed. */
	reset: () => void;
	/** What a reader can see now. */
	observe: () => Promise<S>;
}

/** What one quiet point between two events looked like. */
export interface Quiet<S> {
	seen: S;
	held: number[];
}

export interface ScheduleRun<S> {
	schedule: Choice[];
	callOrder: number[];
	outcomes: Map<number, Outcome>;
	results: Settled[];
	quiets: Quiet<S>[];
}

/** One op after another in `order`, each to the end, observing before and after each. */
export interface StraightRun<S> {
	order: number[];
	results: Settled[];
	/** `before[i]` and `after[i]` belong to `order[i]`. */
	before: S[];
	after: S[];
}

const quiet = () => new Promise<void>((resolve) => setImmediate(resolve));

const settle = (promise: Promise<unknown>, results: Settled[], op: number) =>
	promise.then(
		(value) => (results[op] = { status: 'ok', value }),
		(error: unknown) =>
			(results[op] = {
				status: 'error',
				message: error instanceof Error ? error.message : String(error)
			})
	);

const enabled = (ops: number, callOrder: number[], held: Held[]): Choice[] => [
	...Array.from({ length: ops }, (_, op) => op)
		.filter((op) => !callOrder.includes(op))
		.map((op) => ({ kind: 'call' as const, op })),
	...held.flatMap(({ op }) =>
		(['ok', 'fail'] as const).map((outcome) => ({ kind: 'settle' as const, op, outcome }))
	)
];

/**
 * Replays `prefix` on fresh stores, then takes the first enabled choice until none is left. Each
 * replay runs to the end so that no store queue is left waiting on a held call. Returns the run and
 * the choices that were enabled at each step after the prefix.
 */
async function runFrom<S>(
	scenario: Scenario<S>,
	gates: Gates,
	prefix: Choice[]
): Promise<{ run: ScheduleRun<S>; branches: Choice[][] }> {
	scenario.reset();
	gates.clear();
	const results: Settled[] = scenario.ops.map(() => ({ status: 'pending' }));
	const callOrder: number[] = [];
	const outcomes = new Map<number, Outcome>();
	const quiets: Quiet<S>[] = [];
	const schedule: Choice[] = [];
	const branches: Choice[][] = [];

	for (;;) {
		let choice = prefix[schedule.length];
		if (!choice) {
			const next = enabled(scenario.ops.length, callOrder, gates.held);
			if (next.length === 0) break;
			branches.push(next);
			choice = next[0];
		}
		schedule.push(choice);
		if (choice.kind === 'call') {
			callOrder.push(choice.op);
			void settle(gates.start(choice.op, scenario.ops[choice.op].run), results, choice.op);
		} else {
			const index = gates.held.findIndex((h) => h.op === choice.op);
			const [held] = gates.held.splice(index, 1);
			outcomes.set(choice.op, choice.outcome);
			if (choice.outcome === 'ok') held.resolve();
			else held.reject(new AppendFailed());
		}
		await quiet();
		quiets.push({ seen: await scenario.observe(), held: gates.held.map((h) => h.op) });
	}
	return {
		run: { schedule, callOrder, outcomes, results, quiets },
		branches
	};
}

/** Calls `check` once for every complete schedule, depth first. Returns how many there were. */
export async function exploreSchedules<S>(
	scenario: Scenario<S>,
	gates: Gates,
	check: (run: ScheduleRun<S>) => Promise<void>
): Promise<number> {
	let count = 0;
	const visit = async (prefix: Choice[]): Promise<void> => {
		const { run, branches } = await runFrom(scenario, gates, prefix);
		count += 1;
		await check(run);
		for (let depth = branches.length - 1; depth >= 0; depth -= 1) {
			const at = prefix.length + depth;
			for (const alternative of branches[depth].slice(1)) {
				await visit([...run.schedule.slice(0, at), alternative]);
			}
		}
	};
	await visit([]);
	return count;
}

/** Runs the ops one after another in `order`, settling each outside call with its outcome. */
export async function straightRun<S>(
	scenario: Scenario<S>,
	gates: Gates,
	order: number[],
	outcomes: ReadonlyMap<number, Outcome>
): Promise<StraightRun<S>> {
	scenario.reset();
	gates.clear();
	gates.auto = outcomes;
	const results: Settled[] = scenario.ops.map(() => ({ status: 'pending' }));
	const before: S[] = [];
	const after: S[] = [];
	for (const op of order) {
		before.push(await scenario.observe());
		await settle(gates.start(op, scenario.ops[op].run), results, op);
		after.push(await scenario.observe());
	}
	gates.clear();
	return { order, results, before, after };
}

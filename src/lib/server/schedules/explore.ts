/**
 * Runs real store code under every schedule up to a bound. JavaScript runs one thing at a time, so
 * the only freedom in the order of events is when each request calls a store and when each awaited
 * outside call (the audit append) finishes, and whether it fails. The explorer holds every outside
 * call that goes through `gate`, then tries every order of calls and settlements, replaying each
 * schedule from a fresh store. Everything else runs to quiet between two events.
 */
import { AsyncLocalStorage, createHook } from 'node:async_hooks';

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

/** Async work that runs to completion inside one quiet point, so it is no scheduling choice. */
const DETERMINISTIC = new Set(['PROMISE', 'TickObject', 'Microtask']);
/**
 * Resources a synchronous call also creates, such as `randomBytes(32)` in `createLink`. Only a
 * callback on one of them (its async form) counts as ungated work.
 */
const SYNC_CAPABLE = new Set(['RANDOMBYTESREQUEST']);

/** Owns the outside calls of one exploration. */
export class Gates {
	private readonly current = new AsyncLocalStorage<number>();
	/** Set while a released outside call runs, whose own I/O is part of that call. */
	private readonly released = new AsyncLocalStorage<true>();
	private held: Held[] = [];
	private auto: ReadonlyMap<number, Outcome> | null = null;
	private readonly inflight = new Set<Promise<unknown>>();
	/** Async work an op started outside any gate, which the explorer cannot order. */
	readonly ungated: { op: number; type: string }[] = [];

	constructor() {
		const syncCapable = new Map<number, { op: number; type: string }>();
		createHook({
			init: (id, type) => {
				const op = this.current.getStore();
				if (op === undefined || this.released.getStore() || DETERMINISTIC.has(type)) return;
				if (SYNC_CAPABLE.has(type)) syncCapable.set(id, { op, type });
				else this.ungated.push({ op, type });
			},
			before: (id) => {
				const found = syncCapable.get(id);
				if (found) this.ungated.push(found);
			}
		}).enable();
	}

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
			const running = this.released.run(true, () => call(...args));
			const done = () => this.inflight.delete(running);
			this.inflight.add(running);
			running.then(done, done);
			return running;
		};
	}

	start<T>(op: number, run: () => Promise<T>): Promise<T> {
		return this.current.run(op, run);
	}

	heldOps(): number[] {
		return this.held.map((h) => h.op);
	}

	/** Lets the held outside call of `op` finish or fail. */
	settle(op: number, outcome: Outcome): void {
		const index = this.held.findIndex((h) => h.op === op);
		if (index === -1) throw new Error(`replay diverged: op ${op} holds no outside call`);
		const [held] = this.held.splice(index, 1);
		if (outcome === 'ok') held.resolve();
		else held.reject(new AppendFailed());
	}

	/** Waits until released outside calls are done and all promise work has run. */
	async quiet(): Promise<void> {
		do {
			await Promise.allSettled([...this.inflight]);
			await new Promise<void>((resolve) => setImmediate(resolve));
		} while (this.inflight.size > 0);
	}

	/** Starts a run: held calls wait for `settle`, or with `outcomes` settle at once. */
	begin(outcomes: ReadonlyMap<number, Outcome> | null = null): void {
		this.held = [];
		this.auto = outcomes;
		this.ungated.length = 0;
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
	reset: () => void | Promise<void>;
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

const pendingResults = (count: number): Settled[] =>
	Array.from({ length: count }, () => ({ status: 'pending' }));

const settle = (promise: Promise<unknown>, results: Settled[], op: number) =>
	promise.then(
		(value) => (results[op] = { status: 'ok', value }),
		(error: unknown) =>
			(results[op] = {
				status: 'error',
				message: error instanceof Error ? error.message : String(error)
			})
	);

const enabled = (ops: number, callOrder: number[], held: number[]): Choice[] => [
	...Array.from({ length: ops }, (_, op) => op)
		.filter((op) => !callOrder.includes(op))
		.map((op) => ({ kind: 'call' as const, op })),
	...held.flatMap((op) =>
		(['ok', 'fail'] as const).map((outcome) => ({ kind: 'settle' as const, op, outcome }))
	)
];

/**
 * An op that awaits I/O, a timer or anything else outside a gate can finish in an order the
 * explorer never chose, so a pass would skip schedules. Refuse the run instead.
 */
function refuseUngated<S>(scenario: Scenario<S>, gates: Gates): void {
	if (gates.ungated.length === 0) return;
	const found = gates.ungated.map(({ op, type }) => `"${scenario.ops[op].label}" (${type})`);
	throw new Error(
		`ungated async work: ${[...new Set(found)].join(', ')}. Wrap that outside call in gates.gate.`
	);
}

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
	await scenario.reset();
	gates.begin();
	const results = pendingResults(scenario.ops.length);
	const callOrder: number[] = [];
	const outcomes = new Map<number, Outcome>();
	const quiets: Quiet<S>[] = [];
	const schedule: Choice[] = [];
	const branches: Choice[][] = [];

	for (;;) {
		let choice = prefix[schedule.length];
		if (!choice) {
			const next = enabled(scenario.ops.length, callOrder, gates.heldOps());
			if (next.length === 0) break;
			branches.push(next);
			choice = next[0];
		}
		schedule.push(choice);
		if (choice.kind === 'call') {
			callOrder.push(choice.op);
			void settle(gates.start(choice.op, scenario.ops[choice.op].run), results, choice.op);
		} else {
			gates.settle(choice.op, choice.outcome);
			outcomes.set(choice.op, choice.outcome);
		}
		await gates.quiet();
		quiets.push({ seen: await scenario.observe(), held: gates.heldOps() });
	}
	refuseUngated(scenario, gates);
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
	await scenario.reset();
	gates.begin(outcomes);
	const results = pendingResults(scenario.ops.length);
	const before: S[] = [];
	const after: S[] = [];
	for (const op of order) {
		before.push(await scenario.observe());
		await settle(gates.start(op, scenario.ops[op].run), results, op);
		after.push(await scenario.observe());
	}
	refuseUngated(scenario, gates);
	gates.begin();
	return { order, results, before, after };
}

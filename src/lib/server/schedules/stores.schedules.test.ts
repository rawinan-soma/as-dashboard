/**
 * Every order in which concurrent admin requests can reach the in-memory user store, up to three
 * requests, with every audit append either succeeding or failing. The appends go to this test's
 * PostgreSQL database. See `.claude/skills/store-schedules/SKILL.md`.
 */
import { describe, expect, it, vi } from 'vitest';
import { desc } from 'drizzle-orm';
import type { AuditAction, AuditEntry } from '$lib/audit/contract';
import type { UserRole } from '$lib/domain/model';
import type { UserRow } from '$lib/users/contract';
import { auditPage } from '../audit-log';
import { db } from '../db/client';
import { auditLog } from '../db/schema';
import { useTestDatabase } from '../db/test-database';
import {
	addUser,
	changeRole,
	editUser,
	issueLink,
	removeUser,
	resetUsers,
	userRows,
	type Context
} from '../user-store';
import {
	exploreSchedules,
	straightRun,
	type Op,
	type Outcome,
	type Scenario,
	type ScheduleRun,
	type Settled,
	type StraightRun
} from './explore';

const { gates } = await vi.hoisted(async () => {
	const { Gates } = await import('./explore');
	return { gates: new Gates() };
});

vi.mock('../audit-log', async (actual) => {
	const real = await actual<typeof import('../audit-log')>();
	return { ...real, appendAudit: gates.gate(real.appendAudit) };
});

const NOW = new Date('2026-03-01T02:00:00.000Z');
const ME = 'admin@dev.local';
const OTHER_ADMIN = 'kanokwan.s@ssj-cr.example';
const as = (actor: string, minutes = 0): Context => ({
	actor,
	now: new Date(NOW.getTime() + minutes * 60_000)
});
/** Seed ids: 1 admin@dev.local, 2 kanokwan (admin), 3 prasert (viewer), 4 wilaiwan (viewer). */
const SEED = { me: 1, otherAdmin: 2, prasert: 3, wilaiwan: 4 };

useTestDatabase();

interface StoreOp extends Op {
	/** The audit action a change by this op writes, or null for an action that is never audited. */
	audits: AuditAction | null;
}

interface Seen {
	users: UserRow[];
	/** This run's entries, oldest first, numbered from 1. */
	audit: AuditEntry[];
}

/**
 * The audit log is append-only even for tests, so a run cannot empty it. `reset` notes the last id
 * instead, and a run sees only the entries after it.
 */
let before = 0;

async function reset(): Promise<void> {
	resetUsers(NOW);
	const [last] = await db()
		.select({ id: auditLog.id })
		.from(auditLog)
		.orderBy(desc(auditLog.id))
		.limit(1);
	before = last?.id ?? 0;
}

const observe = async (): Promise<Seen> => ({
	users: await userRows(ME),
	audit: (await auditPage(1))!.entries
		.filter((entry) => entry.id > before)
		.reverse()
		.map((entry) => ({ ...entry, id: entry.id - before }))
});

const userOp = (
	label: string,
	audits: AuditAction | null,
	run: () => Promise<unknown>
): StoreOp => ({
	label,
	audits,
	run
});

const role = (id: number, to: UserRole, actor = ME) =>
	userOp(`${actor} sets user ${id} to ${to}`, 'change_role', () => changeRole(as(actor), id, to));

const addMalee = userOp('add malee', 'add_user', () =>
	addUser(as(ME), { email: 'malee@test.example', realName: 'มาลี', agency: 'ก', role: 'viewer' })
);

/** `schedules` is how many complete schedules the explorer must find; a change means it explores differently. */
const SCENARIOS: { name: string; schedules: number; ops: StoreOp[] }[] = [
	{
		name: 'three admin actions on one user',
		schedules: 80,
		ops: [
			userOp('issue a link for user 3', 'issue_link', () => issueLink(as(ME, 1), SEED.prasert)),
			userOp('edit user 3', null, () =>
				editUser(as(ME), SEED.prasert, { realName: 'ชื่อใหม่', agency: 'หน่วยใหม่' })
			),
			role(SEED.prasert, 'admin')
		]
	},
	{
		name: 'the two admins demote and remove each other',
		schedules: 192,
		ops: [
			userOp('admin@dev.local removes kanokwan', 'remove_user', () =>
				removeUser(as(ME), SEED.otherAdmin)
			),
			role(SEED.me, 'viewer', OTHER_ADMIN),
			role(SEED.wilaiwan, 'admin')
		]
	},
	{
		name: 'the same email added twice',
		schedules: 172,
		ops: [
			addMalee,
			userOp('add MALEE', 'add_user', () =>
				addUser(as(ME), {
					email: ' MALEE@test.example ',
					realName: 'มาลี',
					agency: 'ข',
					role: 'admin'
				})
			),
			userOp('remove user 3', 'remove_user', () => removeUser(as(ME), SEED.prasert))
		]
	}
];

const scenarioOf = ({ name, ops }: { name: string; ops: Op[] }): Scenario<Seen> => ({
	name,
	ops,
	reset,
	observe
});

/** Issued tokens are random; everything else an op returns is fixed by its input. */
const comparable = (settled: Settled): unknown =>
	JSON.parse(JSON.stringify(settled, (key, value) => (key === 'token' ? '<token>' : value)));

const adminCount = (seen: Seen) => seen.users.filter((u) => u.role === 'admin').length;

const explain = (ops: StoreOp[], run: ScheduleRun<Seen>) =>
	run.schedule
		.map((c) =>
			c.kind === 'call'
				? `call "${ops[c.op].label}"`
				: `audit append of "${ops[c.op].label}" ${c.outcome === 'ok' ? 'succeeds' : 'fails'}`
		)
		.join(' -> ');

/** What must hold when the ops run one at a time: the spec the schedules are held to. */
function checkStraight(
	ops: StoreOp[],
	straight: StraightRun<Seen>,
	outcomes: ReadonlyMap<number, Outcome>
) {
	straight.order.forEach((op, i) => {
		const { before, after } = { before: straight.before[i], after: straight.after[i] };
		const label = ops[op].label;
		const newEntries = after.audit.slice(before.audit.length);
		if (outcomes.get(op) !== 'fail') {
			expect(
				straight.results[op],
				`"${label}" is not refused by an earlier failed append`
			).not.toEqual({ status: 'error', message: 'append failed' });
		}
		if (outcomes.get(op) === 'fail') {
			expect(straight.results[op], `"${label}" rejects when its append fails`).toEqual({
				status: 'error',
				message: 'append failed'
			});
		}
		if (straight.results[op].status === 'error') {
			expect(after, `"${label}" failed, so nothing changed`).toEqual(before);
			return;
		}
		const changed = JSON.stringify(after.users) !== JSON.stringify(before.users);
		const audits = ops[op].audits;
		if (audits && changed) {
			expect(
				newEntries.map((e) => e.action),
				`"${label}" changed state with one audit entry`
			).toEqual([audits]);
		} else {
			expect(newEntries, `"${label}" wrote no audit entry`).toEqual([]);
		}
		expect(adminCount(after), `"${label}" kept an admin`).toBeGreaterThan(0);
	});
}

function checkSchedule(ops: StoreOp[], run: ScheduleRun<Seen>, straight: StraightRun<Seen>) {
	const where = explain(ops, run);
	run.quiets.forEach(({ seen, held }, step) => {
		const at = `after step ${step + 1} of: ${where}`;
		expect(adminCount(seen), `an admin remains ${at}`).toBeGreaterThan(0);
		expect(held.length, `one change at a time ${at}`).toBeLessThanOrEqual(1);
		for (const op of held) {
			const before = straight.before[straight.order.indexOf(op)];
			expect(seen.users, `"${ops[op].label}" invisible until its audit append ends ${at}`).toEqual(
				before.users
			);
		}
	});

	const pending = run.results.flatMap((r, op) => (r.status === 'pending' ? [ops[op].label] : []));
	expect(pending, `every request finished in: ${where}`).toEqual([]);
	expect(
		run.results.map(comparable),
		`each request got the answer it gets alone, in: ${where}`
	).toEqual(straight.results.map(comparable));
	const end = run.quiets.at(-1)!.seen;
	const straightEnd = straight.after.at(-1)!;
	expect(end.users, `users end as in call order, in: ${where}`).toEqual(straightEnd.users);
	expect(end.audit, `audit as in call order, ids counting up from 1, in: ${where}`).toEqual(
		straightEnd.audit
	);
}

describe('store changes under every schedule (OQ-26)', () => {
	for (const spec of SCENARIOS) {
		it(spec.name, async () => {
			const scenario = scenarioOf(spec);
			const straights = new Map<string, StraightRun<Seen>>();
			const count = await exploreSchedules(scenario, gates, async (run) => {
				const key = `${run.callOrder.join()}|${[...run.outcomes].sort().join()}`;
				let straight = straights.get(key);
				if (!straight) {
					straight = await straightRun(scenario, gates, run.callOrder, run.outcomes);
					checkStraight(spec.ops, straight, run.outcomes);
					straights.set(key, straight);
				}
				checkSchedule(spec.ops, run, straight);
			});
			console.log(`${spec.name}: ${count} schedules, ${straights.size} call orders and outcomes`);
			expect(count, 'schedules explored').toBe(spec.schedules);
		});
	}
});

describe('the explorer refuses a run it cannot order', () => {
	it('fails on async work outside a gate', async () => {
		const timer: Op = {
			label: 'wait on a timer',
			run: () => new Promise((resolve) => setTimeout(resolve, 1))
		};
		await expect(
			exploreSchedules(scenarioOf({ name: 'ungated', ops: [timer] }), gates, async () => {})
		).rejects.toThrow(/ungated async work: "wait on a timer" \(Timeout\)/);
	});

	it('fails when a replay settles a call that is not held', () => {
		gates.begin();
		expect(() => gates.settle(0, 'ok')).toThrow(/replay diverged/);
	});
});

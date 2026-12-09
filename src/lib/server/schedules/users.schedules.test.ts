/**
 * Concurrent admin requests and setup-link uses against the user store in PostgreSQL, in every
 * order up to three requests. See `.claude/skills/store-schedules/SKILL.md`.
 */
import { gt } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import type { UserRole } from '$lib/domain/model';
import type { UserRow } from '$lib/users/contract';
import { db } from '../db/client';
import { auditLog } from '../db/schema';
import { useTestDatabase, type AuditHold } from '../db/test-database';
import { hashToken, LINK_LIFETIME_MS } from '../setup-link';
import {
	addUser,
	changeRole,
	editUser,
	issueLink,
	removeUser,
	useLink,
	userRows,
	type Context
} from '../user-store';

const database = useTestDatabase();

const NOW = new Date('2026-03-01T02:00:00.000Z');
const ME = 'admin@dev.local';
const OTHER_ADMIN = 'kanokwan.s@ssj-cr.example';
const as = (actor: string): Context => ({ actor, now: NOW });
/** Seed ids: 1 admin@dev.local, 2 kanokwan (admin), 3 prasert (viewer), 4 wilaiwan (viewer). */
const SEED = { me: 1, otherAdmin: 2, prasert: 3, wilaiwan: 4 };
/** Prasert's link in every scenario, so a request can use it. */
const PRASERT_TOKEN = 'prasert-link-token-for-the-schedules';

interface Op {
	label: string;
	run: () => Promise<unknown>;
}

type Settled = { status: 'ok'; value: unknown } | { status: 'error'; message: string };

interface Seen {
	users: UserRow[];
	/** This run's audit entries, without ids or times: concurrent inserts may take ids in any order. */
	audit: string[];
}

let before = 0;

async function reset(): Promise<void> {
	await database.seedUsers(NOW);
	await database.asOwner(async (sql) => {
		await sql`DELETE FROM password_setup_links WHERE user_id = ${SEED.prasert}`;
		await sql`INSERT INTO password_setup_links (token_hash, user_id, expires_at)
			VALUES (${hashToken(PRASERT_TOKEN)}, ${SEED.prasert}, ${new Date(NOW.getTime() + LINK_LIFETIME_MS)})`;
		const [{ last }] = await sql`SELECT coalesce(max(id), 0)::int AS last FROM audit_log`;
		before = last;
	});
}

async function observe(): Promise<Seen> {
	const entries = await db().select().from(auditLog).where(gt(auditLog.id, before));
	return {
		users: await userRows(ME),
		audit: entries
			.map(({ actorEmail, action, targetEmail, role }) =>
				[actorEmail, action, targetEmail, role].join(' ')
			)
			.sort()
	};
}

const settle = (run: Promise<unknown>): Promise<Settled> =>
	run.then(
		(value) => ({ status: 'ok', value }),
		(error: Error) => ({ status: 'error', message: error.message })
	);

/** Issued tokens are random; everything else a request returns is fixed by its input. */
const comparable = (settled: Settled): unknown =>
	JSON.parse(JSON.stringify(settled, (key, value) => (key === 'token' ? '<token>' : value)));

async function oneAtATime(ops: Op[], order: number[]) {
	await reset();
	const results: Settled[] = [];
	for (const op of order) results[op] = await settle(ops[op].run());
	return { results, seen: await observe() };
}

/**
 * Starts the requests in `order` while audit inserts are held. After each start it waits until
 * every request not yet finished waits for a lock, so the next one starts against a known state.
 */
async function concurrently(ops: Op[], order: number[]) {
	await reset();
	const hold: AuditHold = await database.holdAuditInserts();
	const running: Promise<Settled>[] = [];
	const done = new Set<number>();
	try {
		for (const op of order) {
			running[op] = settle(ops[op].run()).then((settled) => {
				done.add(op);
				return settled;
			});
			const started = running.filter(Boolean).length;
			for (let tries = 0; done.size + (await hold.blocked()) !== started; tries++) {
				if (tries > 500) throw new Error(`"${ops[op].label}" neither finished nor waits`);
				await new Promise((resolve) => setTimeout(resolve, 10));
			}
		}
		const held = {
			seen: await observe(),
			done: order.filter((op) => done.has(op)),
			waiting: order.length - done.size
		};
		await hold.release();
		return { held, results: await Promise.all(running), seen: await observe() };
	} catch (error) {
		await hold.release();
		throw error;
	}
}

const adminCount = (seen: Seen) => seen.users.filter((u) => u.role === 'admin').length;

function permutations(n: number): number[][] {
	if (n === 0) return [[]];
	return permutations(n - 1).flatMap((rest) =>
		Array.from({ length: n }, (_, i) => [...rest.slice(0, i), n - 1, ...rest.slice(i)])
	);
}

const role = (id: number, to: UserRole, actor = ME): Op => ({
	label: `${actor} sets user ${id} to ${to}`,
	run: () => changeRole(as(actor), id, to)
});

const add = (email: string, agency: string, userRole: UserRole): Op => ({
	label: `add ${email.trim()}`,
	run: () => addUser(as(ME), { email, realName: 'มาลี', agency, role: userRole })
});

const SCENARIOS: { name: string; ops: Op[] }[] = [
	{
		name: 'three admin actions on one user',
		ops: [
			{ label: 'issue a link for user 3', run: () => issueLink(as(ME), SEED.prasert) },
			{
				label: 'edit user 3',
				run: () => editUser(as(ME), SEED.prasert, { realName: 'ชื่อใหม่', agency: 'หน่วยใหม่' })
			},
			role(SEED.prasert, 'admin')
		]
	},
	{
		name: 'the two admins demote and remove each other',
		ops: [
			{
				label: 'admin@dev.local removes kanokwan',
				run: () => removeUser(as(ME), SEED.otherAdmin)
			},
			role(SEED.me, 'viewer', OTHER_ADMIN),
			role(SEED.wilaiwan, 'admin')
		]
	},
	{
		name: 'the same email added twice',
		ops: [
			add('malee@test.example', 'ก', 'viewer'),
			add(' MALEE@test.example ', 'ข', 'admin'),
			{ label: 'remove user 3', run: () => removeUser(as(ME), SEED.prasert) }
		]
	},
	{
		name: 'a link used while two admins replace it',
		ops: [
			{
				label: 'set a password through user 3’s link',
				run: () => useLink(PRASERT_TOKEN, 'kp4-ralu-9xw', NOW)
			},
			{ label: 'admin@dev.local issues user 3 a link', run: () => issueLink(as(ME), SEED.prasert) },
			{
				label: 'kanokwan issues user 3 a link',
				run: () => issueLink(as(OTHER_ADMIN), SEED.prasert)
			}
		]
	}
];

describe('user store changes in every order (FR-05 to FR-08, FR-02, OQ-26)', () => {
	for (const { name, ops } of SCENARIOS) {
		it(name, { timeout: 120_000 }, async () => {
			const orders = permutations(ops.length);
			let overlapped = 0;
			for (const order of orders) {
				const where = order.map((op) => `"${ops[op].label}"`).join(' -> ');
				const alone = await oneAtATime(ops, order);
				const run = await concurrently(ops, order);
				const heldAlone = await oneAtATime(ops, run.held.done);

				overlapped = Math.max(overlapped, run.held.waiting);
				expect(
					adminCount(run.held.seen),
					`an admin remains while held, in: ${where}`
				).toBeGreaterThan(0);
				expect(adminCount(run.seen), `an admin remains, in: ${where}`).toBeGreaterThan(0);
				expect(
					run.held.seen,
					`a change is invisible until its audit insert commits, in: ${where}`
				).toEqual(heldAlone.seen);
				expect(
					run.results.map(comparable),
					`each request got the answer it gets one at a time, in: ${where}`
				).toEqual(alone.results.map(comparable));
				expect(run.seen.users, `users end as one at a time, in: ${where}`).toEqual(
					alone.seen.users
				);
				expect(run.seen.audit, `one audit entry per change, in: ${where}`).toEqual(
					alone.seen.audit
				);
			}
			console.log(`${name}: ${orders.length} orders, up to ${overlapped} requests held at once`);
			expect(orders).toHaveLength(6);
			expect(overlapped, 'the requests overlap in some order').toBeGreaterThanOrEqual(2);
		});
	}
});

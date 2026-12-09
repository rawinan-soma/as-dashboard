import postgres from 'postgres';
import { describe, expect, it } from 'vitest';
import { appendAudit, auditPage } from './audit-log';
import { replaceKinds } from './data-store';
import { db } from './db/client';
import { useTestDatabase } from './db/test-database';

const database = useTestDatabase();

const AT = new Date('2026-03-01T02:00:00.000Z');

async function appendMany(count: number): Promise<void> {
	for (let i = 1; i <= count; i++) {
		await appendAudit(
			db(),
			{ actor: 'admin@dev.local', now: AT },
			{
				action: 'issue_link',
				targetEmail: `u${i}@x.example`
			}
		);
	}
}

const targets = async (page: number) =>
	(await auditPage(page))!.entries.map((entry) =>
		'targetEmail' in entry ? entry.targetEmail : null
	);

describe('audit log (FR-24, SC-07)', () => {
	it('starts empty with one page', async () => {
		expect(await auditPage(1)).toEqual({ entries: [], page: 1, pageCount: 1, total: 0 });
		expect(await auditPage(2)).toBeNull();
	});

	it('keeps who, what and when, and names an import by its file and kinds', async () => {
		await appendAudit(
			db(),
			{ actor: 'kanokwan.s@ssj-cr.example', now: AT },
			{
				action: 'change_role',
				targetEmail: 'prasert.j@sso-wc.example',
				role: 'admin'
			}
		);
		await replaceKinds(
			{ actor: 'admin@dev.local', now: AT },
			{
				fileName: 'รอบ 2.xlsx',
				content: new Uint8Array([1]),
				data: { village: { places: [], results: [] }, water: { places: [], results: [] } }
			}
		);
		expect((await auditPage(1))!.entries).toEqual([
			{
				id: 2,
				actor: 'admin@dev.local',
				at: '2026-03-01T02:00:00.000Z',
				action: 'import',
				fileName: 'รอบ 2.xlsx',
				kinds: ['village', 'water']
			},
			{
				id: 1,
				actor: 'kanokwan.s@ssj-cr.example',
				at: '2026-03-01T02:00:00.000Z',
				action: 'change_role',
				targetEmail: 'prasert.j@sso-wc.example',
				role: 'admin'
			}
		]);
	});

	it('fits exactly 50 entries on one page', async () => {
		await appendMany(50);
		expect(await auditPage(1)).toMatchObject({ page: 1, pageCount: 1, total: 50 });
		expect(await targets(1)).toHaveLength(50);
		expect(await auditPage(2)).toBeNull();
	});

	it('pages 132 entries newest first as 50, 50 and 32', async () => {
		await appendMany(132);
		expect(await auditPage(3)).toMatchObject({ page: 3, pageCount: 3, total: 132 });
		expect((await targets(1))[0]).toBe('u132@x.example');
		expect((await targets(1)).at(-1)).toBe('u83@x.example');
		expect((await targets(2))[0]).toBe('u82@x.example');
		expect((await targets(2)).at(-1)).toBe('u33@x.example');
		expect(await targets(3)).toHaveLength(32);
		expect((await targets(3)).at(-1)).toBe('u1@x.example');
	});

	it('has no page outside 1 to pageCount, nor a fractional one', async () => {
		await appendMany(51);
		for (const page of [0, -1, 3, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
			expect(await auditPage(page)).toBeNull();
		}
	});
});

describe('the app role cannot change the audit log (NFR-10)', () => {
	const asApp = async (statement: string) => {
		const sql = postgres(database.appUrl(), { max: 1, onnotice: () => {} });
		try {
			return await sql.unsafe(statement);
		} finally {
			await sql.end();
		}
	};

	it('refuses UPDATE, DELETE and TRUNCATE, and keeps the entry', async () => {
		await appendMany(1);
		for (const statement of [
			`UPDATE audit_log SET actor_email = 'someone@else.example'`,
			'DELETE FROM audit_log',
			'TRUNCATE audit_log',
			'TRUNCATE audit_log CASCADE'
		]) {
			await expect(asApp(statement), statement).rejects.toThrow(/permission denied/);
		}
		expect(await asApp('SELECT actor_email FROM audit_log')).toEqual([
			{ actor_email: 'admin@dev.local' }
		]);
	});

	it('still refuses through the triggers if the grants were ever widened', async () => {
		await appendMany(1);
		await database.asOwner((sql) =>
			sql.unsafe('GRANT UPDATE, DELETE, TRUNCATE ON audit_log TO as_dashboard_app')
		);
		for (const statement of [
			`UPDATE audit_log SET actor_email = 'someone@else.example'`,
			'DELETE FROM audit_log',
			'TRUNCATE audit_log'
		]) {
			await expect(asApp(statement), statement).rejects.toThrow(/append-only/);
		}
		expect((await auditPage(1))!.total).toBe(1);
	});
});

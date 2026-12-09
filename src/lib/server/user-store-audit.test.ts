import { beforeEach, describe, expect, it } from 'vitest';
import { auditPage } from './audit-log';
import { useTestDatabase } from './db/test-database';
import {
	addUser,
	changeRole,
	editUser,
	issueLink,
	removeUser,
	useLink,
	userRows
} from './user-store';

const database = useTestDatabase();

const ME = 'admin@dev.local';
const NOW = new Date('2026-03-01T02:00:00.000Z');
const context = { actor: ME, now: NOW };
const OTHER_ADMIN = 'kanokwan.s@ssj-cr.example';
const VIEWER = 'prasert.j@sso-wc.example';

const idOf = async (email: string) => (await userRows(ME)).find((r) => r.email === email)!.id;
const entries = async () => (await auditPage(1))!.entries;
const newUser = { email: ' Malee.R@Test.example ', realName: 'มาลี', agency: 'สสอ.ทดสอบ' };

beforeEach(() => database.seedUsers(NOW));

describe('user actions write the audit log (FR-24)', () => {
	it('records adding a user with the stored email and role', async () => {
		await addUser(context, { ...newUser, role: 'admin' });
		expect(await entries()).toEqual([
			{
				id: 1,
				actor: ME,
				at: NOW.toISOString(),
				action: 'add_user',
				targetEmail: 'malee.r@test.example',
				role: 'admin'
			}
		]);
	});

	it('records issuing a link, removing a user and a real role change', async () => {
		const viewer = await idOf(VIEWER);
		await issueLink(context, viewer);
		await changeRole(context, viewer, 'admin');
		await removeUser(context, viewer);
		expect(await entries()).toMatchObject([
			{ id: 3, actor: ME, action: 'remove_user', targetEmail: VIEWER },
			{ id: 2, actor: ME, action: 'change_role', targetEmail: VIEWER, role: 'admin' },
			{ id: 1, actor: ME, action: 'issue_link', targetEmail: VIEWER }
		]);
	});

	it('writes nothing for the same role, an edit, a used link, or a refusal', async () => {
		const viewer = await idOf(VIEWER);
		const me = await idOf(ME);
		expect(await changeRole(context, viewer, 'viewer')).toEqual({ ok: true });
		expect((await editUser(context, viewer, { realName: 'ใหม่', agency: 'ใหม่' })).ok).toBe(true);
		const added = await addUser(context, { ...newUser, role: 'viewer' });
		if (!added.ok) throw new Error('could not add the test user');
		expect(await useLink(added.issued.token, 'kp4-ralu-9xw', NOW)).toBe('malee.r@test.example');

		expect((await addUser(context, { ...newUser, email: VIEWER, role: 'viewer' })).ok).toBe(false);
		expect((await issueLink(context, 999)).ok).toBe(false);
		expect((await removeUser(context, me)).ok).toBe(false);
		expect((await changeRole(context, me, 'viewer')).ok).toBe(false);
		expect(await entries()).toMatchObject([{ id: 1, action: 'add_user' }]);
	});

	it('leaves the users unchanged when the audit entry cannot be written (OQ-26)', async () => {
		const before = await userRows(ME);
		const viewer = await idOf(VIEWER);
		const otherAdmin = await idOf(OTHER_ADMIN);
		const attempts = [
			() => addUser(context, { ...newUser, role: 'viewer' }),
			() => issueLink(context, viewer),
			() => removeUser(context, otherAdmin),
			() => changeRole(context, viewer, 'admin')
		];
		await database.refuseAuditInserts();
		for (const attempt of attempts) {
			await expect(attempt()).rejects.toMatchObject({
				cause: { message: 'audit insert refused for the test' }
			});
		}
		expect(await userRows(ME)).toEqual(before);
		expect(await entries()).toEqual([]);
	});

	it('keeps every change and its entry when admin actions overlap', async () => {
		const viewer = await idOf(VIEWER);
		const results = await Promise.all([
			addUser(context, { ...newUser, email: 'a@test.example', role: 'viewer' }),
			addUser(context, { ...newUser, email: 'b@test.example', role: 'viewer' }),
			changeRole(context, viewer, 'admin'),
			editUser(context, viewer, { realName: 'ใหม่', agency: 'ใหม่' })
		]);
		expect(results.every((result) => result.ok)).toBe(true);

		const rows = await userRows(ME);
		expect(rows.filter((r) => r.email.endsWith('@test.example')).map((r) => r.email)).toEqual([
			'a@test.example',
			'b@test.example'
		]);
		expect(rows.find((r) => r.email === VIEWER)).toMatchObject({ role: 'admin', realName: 'ใหม่' });
		expect((await entries()).map((e) => e.action).sort()).toEqual([
			'add_user',
			'add_user',
			'change_role'
		]);
	});

	it('lets exactly one of two overlapping conflicting actions through', async () => {
		const adds = await Promise.all([
			addUser(context, { ...newUser, role: 'viewer' }),
			addUser(context, { ...newUser, role: 'viewer' })
		]);
		expect(adds.map((r) => r.ok).sort()).toEqual([false, true]);
		expect(adds.find((r) => !r.ok)).toEqual({
			ok: false,
			fieldErrors: { email: 'อีเมลนี้เป็นผู้ใช้อยู่แล้ว' }
		});

		const removals = await Promise.all([
			removeUser({ actor: OTHER_ADMIN, now: NOW }, await idOf(ME)),
			removeUser(context, await idOf(OTHER_ADMIN))
		]);
		expect(removals.map((r) => r.ok).sort()).toEqual([false, true]);
		expect((await userRows(OTHER_ADMIN)).filter((r) => r.role === 'admin')).toHaveLength(1);
		expect((await entries()).map((e) => e.action).sort()).toEqual(['add_user', 'remove_user']);
	});

	it('does not audit editing a name and agency', async () => {
		await editUser(context, await idOf(ME), { realName: 'ปรีชา', agency: 'สสจ.ทดสอบ' });
		expect(await entries()).toEqual([]);
	});
});

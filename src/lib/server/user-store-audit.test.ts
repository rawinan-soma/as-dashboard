import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as auditLog from './audit-log';
import {
	addUser,
	changeRole,
	editUser,
	issueLink,
	removeUser,
	resetUsers,
	useLink,
	userRows
} from './user-store';

vi.mock('./audit-log', async (actual) => {
	const real = await actual<typeof import('./audit-log')>();
	return { ...real, appendAudit: vi.fn(real.appendAudit) };
});

const ME = 'admin@dev.local';
const NOW = new Date('2026-03-01T02:00:00.000Z');
const context = { actor: ME, now: NOW };
const OTHER_ADMIN = 'kanokwan.s@ssj-cr.example';
const VIEWER = 'prasert.j@sso-wc.example';

const idOf = async (email: string) => (await userRows(ME)).find((r) => r.email === email)!.id;
const entries = async () => (await auditLog.auditPage(1))!.entries;
const newUser = { email: ' Malee.R@Test.example ', realName: 'มาลี', agency: 'สสอ.ทดสอบ' };

beforeEach(() => {
	resetUsers();
	auditLog.resetAuditLog();
});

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
		expect(await useLink(added.issued.token, NOW)).toBe('malee.r@test.example');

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
		for (const attempt of attempts) {
			vi.mocked(auditLog.appendAudit).mockRejectedValueOnce(new Error('audit store down'));
			await expect(attempt()).rejects.toThrow('audit store down');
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
		expect(rows.filter((r) => r.email.endsWith('@test.example')).map((r) => r.id)).toEqual([
			11, 12
		]);
		expect(rows.find((r) => r.email === VIEWER)).toMatchObject({ role: 'admin', realName: 'ใหม่' });
		expect((await entries()).map((e) => e.action)).toEqual(['change_role', 'add_user', 'add_user']);
	});

	it('checks each overlapping action against the state the one before it left', async () => {
		const [first, second] = await Promise.all([
			addUser(context, { ...newUser, role: 'viewer' }),
			addUser(context, { ...newUser, role: 'viewer' })
		]);
		expect([first.ok, second.ok]).toEqual([true, false]);

		const removals = await Promise.all([
			removeUser({ actor: OTHER_ADMIN, now: NOW }, await idOf(ME)),
			removeUser(context, await idOf(OTHER_ADMIN))
		]);
		expect(removals.map((r) => r.ok)).toEqual([true, false]);
		expect((await userRows(OTHER_ADMIN)).filter((r) => r.role === 'admin')).toHaveLength(1);
	});
});

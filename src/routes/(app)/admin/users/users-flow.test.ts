import { isActionFailure } from '@sveltejs/kit';
import { beforeEach, describe, expect, it } from 'vitest';
import { linkHolder } from '$lib/server/user-store';
import type { UsersOutcome } from '$lib/users/contract';
import { actions, load } from './+page.server';
import { useTestDatabase } from '$lib/server/db/test-database';

type ActionEvent = Parameters<typeof actions.add>[0];
type Action = keyof typeof actions;

const ME = 'admin@dev.local';
const OTHER_ADMIN = 'kanokwan.s@ssj-cr.example';
const HOURS_72 = 72 * 60 * 60 * 1000;

async function post(action: Action, fields: Record<string, string | number>, actor = ME) {
	const form = new FormData();
	for (const [name, value] of Object.entries(fields)) form.set(name, String(value));
	const url = new URL(`https://map.example.org/admin/users?/${action}`);
	const request = new Request(url, { method: 'POST', body: form });
	const event = {
		request,
		url,
		locals: { user: { id: 1, email: actor, role: 'admin' } }
	} as ActionEvent;
	const run = actions[action] as (event: ActionEvent) => Promise<unknown>;
	const result = await run(event);
	return isActionFailure(result)
		? { code: result.status, ...(result.data as unknown as UsersOutcome) }
		: { code: 200, ...(result as UsersOutcome) };
}

const rows = async (actor = ME) =>
	(await load({ locals: { user: { id: 1, email: actor, role: 'admin' } } } as never)).users;
const row = async (email: string) => (await rows()).find((r) => r.email === email);
const idOf = async (email: string) => (await row(email))!.id;

function tokenOf(outcome: object): string {
	if (!('link' in outcome)) throw new Error(`No link in ${JSON.stringify(outcome)}`);
	const { url } = outcome.link as { url: string };
	return url.slice(url.lastIndexOf('/') + 1);
}

const newUser = {
	email: '  Malee.R@SSO-Test.example ',
	realName: ' มาลี รักษ์ดี ',
	agency: ' สสอ.ทดสอบ ',
	role: 'viewer'
};

const database = useTestDatabase();

beforeEach(() => database.seedUsers());

describe('users page list', () => {
	it('lists admins first, then everyone by email, and marks only the actor’s own row', async () => {
		const list = await rows();
		const admins = list.filter((r) => r.role === 'admin');
		const viewers = list.filter((r) => r.role === 'viewer');
		expect(list.slice(0, admins.length)).toEqual(admins);
		expect(admins.map((r) => r.email)).toEqual([ME, OTHER_ADMIN]);
		expect(viewers.map((r) => r.email)).toEqual(viewers.map((r) => r.email).sort());
		expect(list.filter((r) => r.isSelf).map((r) => r.email)).toEqual([ME]);
		expect(await row(ME)).toMatchObject({ realName: '', agency: '' });
	});

	it('never sends a token or hash to the page', async () => {
		expect(Object.keys((await rows())[0]).sort()).toEqual(
			['agency', 'email', 'hasPassword', 'id', 'isSelf', 'linkExpiresAt', 'realName', 'role'].sort()
		);
	});
});

describe('add a user (FR-05)', () => {
	it('trims the fields, lower-cases the email, and returns a 72-hour link at /setup', async () => {
		const before = Date.now();
		const outcome = await post('add', newUser);
		const after = Date.now();

		expect(outcome).toMatchObject({
			code: 200,
			action: 'add',
			status: 'done',
			link: { email: 'malee.r@sso-test.example' }
		});
		const link = (outcome as Extract<UsersOutcome, { action: 'add'; status: 'done' }>).link;
		expect(link.url).toMatch(/^https:\/\/map\.example\.org\/setup\/[A-Za-z0-9_-]{43}$/);
		const expires = Date.parse(link.expiresAt);
		expect(expires).toBeGreaterThanOrEqual(before + HOURS_72);
		expect(expires).toBeLessThanOrEqual(after + HOURS_72);

		expect(await row('malee.r@sso-test.example')).toMatchObject({
			realName: 'มาลี รักษ์ดี',
			agency: 'สสอ.ทดสอบ',
			role: 'viewer',
			hasPassword: false,
			linkExpiresAt: link.expiresAt,
			isSelf: false
		});
		expect(await linkHolder(tokenOf(outcome), new Date())).toBe('malee.r@sso-test.example');
	});

	it('refuses an email already in the list in any letter case, and keeps what was typed', async () => {
		const count = (await rows()).length;
		const typed = { ...newUser, email: 'KANOKWAN.S@ssj-cr.example' };
		expect(await post('add', typed)).toEqual({
			code: 400,
			action: 'add',
			status: 'refused',
			values: typed,
			fieldErrors: { email: expect.any(String) }
		});
		expect(await rows()).toHaveLength(count);
	});

	it('refuses an email with no @ and blank fields, naming each field', async () => {
		const outcome = await post('add', {
			email: 'malee.ssj-cr.example',
			realName: '   ',
			agency: '',
			role: 'admin'
		});
		expect(outcome).toMatchObject({ code: 400, action: 'add', status: 'refused' });
		expect(Object.keys((outcome as { fieldErrors: object }).fieldErrors).sort()).toEqual([
			'agency',
			'email',
			'realName'
		]);
		expect(await post('add', { ...newUser, email: '  ' })).toMatchObject({
			fieldErrors: { email: expect.any(String) }
		});
	});

	it('rejects a role that is neither viewer nor admin', async () => {
		await expect(post('add', { ...newUser, role: 'owner' })).rejects.toMatchObject({
			status: 400
		});
	});
});

describe('issue a new link (FR-06)', () => {
	it('leaves only the newest link working', async () => {
		const first = tokenOf(await post('add', newUser));
		const id = await idOf('malee.r@sso-test.example');
		const second = await post('link', { userId: id });

		expect(second).toMatchObject({ code: 200, action: 'link', status: 'done', userId: id });
		expect(await linkHolder(first, new Date())).toBeNull();
		expect(await linkHolder(tokenOf(second), new Date())).toBe('malee.r@sso-test.example');
	});

	it('keeps a set password working beside the new link', async () => {
		const id = await idOf('anucha.p@sso-wcr.example');
		await post('link', { userId: id });
		expect(await row('anucha.p@sso-wcr.example')).toMatchObject({ hasPassword: true });
		expect((await row('anucha.p@sso-wcr.example'))!.linkExpiresAt).not.toBeNull();
	});

	it('stops working once it expires', async () => {
		const token = tokenOf(await post('add', newUser));
		expect(await linkHolder(token, new Date(Date.now() + HOURS_72 + 1000))).toBeNull();
	});

	it('refuses a user who no longer exists', async () => {
		expect(await post('link', { userId: 999 })).toMatchObject({
			code: 400,
			action: 'link',
			status: 'refused',
			userId: 999,
			message: expect.any(String)
		});
	});
});

describe('remove a user (FR-07)', () => {
	it('removes the user and their link', async () => {
		const token = tokenOf(await post('add', newUser));
		const id = await idOf('malee.r@sso-test.example');
		expect(await post('remove', { userId: id })).toEqual({
			code: 200,
			action: 'remove',
			status: 'done',
			userId: id
		});
		expect(await row('malee.r@sso-test.example')).toBeUndefined();
		expect(await linkHolder(token, new Date())).toBeNull();
	});

	it('refuses the admin’s own account', async () => {
		const outcome = await post('remove', { userId: await idOf(ME) });
		expect(outcome).toMatchObject({ code: 400, action: 'remove', status: 'refused' });
		expect((outcome as { message: string }).message).toContain('ตัวเอง');
		expect(await row(ME)).toBeDefined();
	});

	it('refuses the last admin, even for an admin demoted mid-request', async () => {
		await post('role', { userId: await idOf(OTHER_ADMIN), role: 'viewer' });
		const outcome = await post('remove', { userId: await idOf(ME) }, OTHER_ADMIN);
		expect(outcome).toMatchObject({ code: 400, action: 'remove', status: 'refused' });
		expect((outcome as { message: string }).message).toContain('อย่างน้อยหนึ่งคน');
		expect(await row(ME)).toBeDefined();
	});

	it('removes another admin while one remains', async () => {
		expect(await post('remove', { userId: await idOf(OTHER_ADMIN) })).toMatchObject({ code: 200 });
		expect((await rows()).filter((r) => r.role === 'admin').map((r) => r.email)).toEqual([ME]);
	});

	it('refuses a user who no longer exists', async () => {
		const id = await idOf('anucha.p@sso-wcr.example');
		await post('remove', { userId: id });
		expect(await post('remove', { userId: id })).toMatchObject({
			code: 400,
			status: 'refused',
			userId: id
		});
	});
});

describe('change a role (FR-08)', () => {
	it('promotes a viewer and demotes an admin while another admin remains', async () => {
		const viewer = await idOf('anucha.p@sso-wcr.example');
		expect(await post('role', { userId: viewer, role: 'admin' })).toEqual({
			code: 200,
			action: 'role',
			status: 'done',
			userId: viewer
		});
		expect((await row('anucha.p@sso-wcr.example'))!.role).toBe('admin');

		await post('role', { userId: await idOf(OTHER_ADMIN), role: 'viewer' });
		expect((await row(OTHER_ADMIN))!.role).toBe('viewer');
	});

	it('refuses the admin’s own role', async () => {
		const outcome = await post('role', { userId: await idOf(ME), role: 'viewer' });
		expect(outcome).toMatchObject({ code: 400, action: 'role', status: 'refused' });
		expect((outcome as { message: string }).message).toContain('ตัวเอง');
		expect((await row(ME))!.role).toBe('admin');
	});

	it('refuses to demote the last admin', async () => {
		await post('role', { userId: await idOf(OTHER_ADMIN), role: 'viewer' });
		const outcome = await post('role', { userId: await idOf(ME), role: 'viewer' }, OTHER_ADMIN);
		expect((outcome as { message: string }).message).toContain('อย่างน้อยหนึ่งคน');
		expect((await row(ME))!.role).toBe('admin');
	});

	it('refuses a user who no longer exists', async () => {
		expect(await post('role', { userId: 999, role: 'admin' })).toMatchObject({
			code: 400,
			action: 'role',
			status: 'refused'
		});
	});
});

describe('edit real name and agency (FR-26)', () => {
	it('fills in the admin’s own empty name and agency, trimmed', async () => {
		const id = await idOf(ME);
		expect(
			await post('edit', { userId: id, realName: ' ปรีชา ดูแลดี ', agency: ' สสจ.ทดสอบ ' })
		).toEqual({ code: 200, action: 'edit', status: 'done', userId: id });
		expect(await row(ME)).toMatchObject({ realName: 'ปรีชา ดูแลดี', agency: 'สสจ.ทดสอบ' });
	});

	it('refuses a blank name or agency and keeps the old values', async () => {
		const id = await idOf(OTHER_ADMIN);
		expect(await post('edit', { userId: id, realName: ' ', agency: 'สสจ.ทดสอบ' })).toMatchObject({
			code: 400,
			action: 'edit',
			status: 'refused',
			userId: id
		});
		expect(await row(OTHER_ADMIN)).toMatchObject({
			realName: 'กนกวรรณ ศรีสุข',
			agency: 'สสจ.เชียงราย'
		});
	});

	it('refuses a user who no longer exists', async () => {
		expect(await post('edit', { userId: 999, realName: 'ก', agency: 'ข' })).toMatchObject({
			code: 400,
			action: 'edit',
			status: 'refused'
		});
	});
});

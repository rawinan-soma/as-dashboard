import { beforeEach, describe, expect, it } from 'vitest';
import { addUser, linkHolder, resetUsers, useLink, userRows } from './user-store';
import { useTestDatabase } from './db/test-database';

const ME = 'admin@dev.local';
const HOURS_72 = 72 * 60 * 60 * 1000;

async function newLink(now = new Date()): Promise<string> {
	const result = await addUser(
		{ actor: ME, now },
		{ email: 'malee.r@sso-test.example', realName: 'มาลี', agency: 'สสอ.ทดสอบ', role: 'viewer' }
	);
	if (!result.ok) throw new Error('could not add the test user');
	return result.issued.token;
}

const row = async (email: string) => (await userRows(ME)).find((r) => r.email === email);

useTestDatabase();

beforeEach(() => resetUsers());

describe('useLink (FR-02)', () => {
	it('marks the password set, uses up the link, and returns the email', async () => {
		const token = await newLink();
		expect(await useLink(token, new Date())).toBe('malee.r@sso-test.example');
		expect(await row('malee.r@sso-test.example')).toMatchObject({
			hasPassword: true,
			linkExpiresAt: null
		});
		expect(await linkHolder(token, new Date())).toBeNull();
	});

	it('works only once', async () => {
		const token = await newLink();
		await useLink(token, new Date());
		expect(await useLink(token, new Date())).toBeNull();
	});

	it('changes nothing for an expired or unknown link', async () => {
		const token = await newLink();
		expect(await useLink(token, new Date(Date.now() + HOURS_72 + 1000))).toBeNull();
		expect(await useLink('not-a-token', new Date())).toBeNull();
		expect(await row('malee.r@sso-test.example')).toMatchObject({ hasPassword: false });
		expect(await linkHolder(token, new Date())).toBe('malee.r@sso-test.example');
	});
});

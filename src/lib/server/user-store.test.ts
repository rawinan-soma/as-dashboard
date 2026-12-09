import { beforeEach, describe, expect, it } from 'vitest';
import { addUser, linkHolder, resetUsers, useLink, userRows } from './user-store';

const ME = 'admin@dev.local';
const HOURS_72 = 72 * 60 * 60 * 1000;

function newLink(now = new Date()): string {
	const result = addUser(
		{ actor: ME, now },
		{ email: 'malee.r@sso-test.example', realName: 'มาลี', agency: 'สสอ.ทดสอบ', role: 'viewer' }
	);
	if (!result.ok) throw new Error('could not add the test user');
	return result.issued.token;
}

const row = (email: string) => userRows(ME).find((r) => r.email === email);

beforeEach(() => resetUsers());

describe('useLink (FR-02)', () => {
	it('marks the password set, uses up the link, and returns the email', () => {
		const token = newLink();
		expect(useLink(token, new Date())).toBe('malee.r@sso-test.example');
		expect(row('malee.r@sso-test.example')).toMatchObject({
			hasPassword: true,
			linkExpiresAt: null
		});
		expect(linkHolder(token, new Date())).toBeNull();
	});

	it('works only once', () => {
		const token = newLink();
		useLink(token, new Date());
		expect(useLink(token, new Date())).toBeNull();
	});

	it('changes nothing for an expired or unknown link', () => {
		const token = newLink();
		expect(useLink(token, new Date(Date.now() + HOURS_72 + 1000))).toBeNull();
		expect(useLink('not-a-token', new Date())).toBeNull();
		expect(row('malee.r@sso-test.example')).toMatchObject({ hasPassword: false });
		expect(linkHolder(token, new Date())).toBe('malee.r@sso-test.example');
	});
});

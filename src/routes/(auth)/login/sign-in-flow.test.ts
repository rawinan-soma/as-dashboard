import { isActionFailure, isRedirect } from '@sveltejs/kit';
import { beforeEach, describe, expect, it } from 'vitest';
import { dev } from '$app/environment';
import { useTestDatabase } from '$lib/server/db/test-database';
import { addUser, useLink } from '$lib/server/user-store';
import { actions } from './+page.server';

type ActionEvent = Parameters<typeof actions.default>[0];

const EMAIL = 'malee.r@sso-test.example';
const PASSWORD = 'kp4-ralu-9xw';
/** A seed viewer who has a link but never set a password. */
const NO_PASSWORD = 'prasert.j@sso-wc.example';

async function userWithPassword(email = EMAIL, password = PASSWORD) {
	const added = await addUser(
		{ actor: 'admin@dev.local', now: new Date() },
		{ email, realName: 'มาลี', agency: 'สสอ.ทดสอบ', role: 'viewer' }
	);
	if (!added.ok) throw new Error('could not add the test user');
	await useLink(added.issued.token, password, new Date());
}

async function signIn(email: string, password: string) {
	const form = new FormData();
	form.set('email', email);
	form.set('password', password);
	const set: Record<string, { value: string; options: object }> = {};
	const cookies = {
		set: (name: string, value: string, options: object) => (set[name] = { value, options })
	};
	const request = new Request('https://map.example.org/login', { method: 'POST', body: form });
	try {
		const result: unknown = await actions.default({ request, cookies } as unknown as ActionEvent);
		if (isActionFailure(result)) return { code: result.status, data: result.data, cookies: set };
		throw new Error(`Expected a failure or a redirect, got ${JSON.stringify(result)}`);
	} catch (thrown) {
		if (!isRedirect(thrown)) throw thrown;
		return { code: thrown.status, location: thrown.location, cookies: set };
	}
}

const database = useTestDatabase();

beforeEach(() => database.seedUsers());

describe('sign-in (FR-01)', () => {
	it('signs in with the right password, sets the session cookie and goes to the map', async () => {
		await userWithPassword();
		const outcome = await signIn(EMAIL, PASSWORD);
		expect(outcome).toMatchObject({ code: 303, location: '/' });
		expect(outcome.cookies.session).toMatchObject({
			options: {
				path: '/',
				httpOnly: true,
				sameSite: 'lax',
				secure: !dev,
				maxAge: 7 * 24 * 60 * 60
			}
		});
		expect(outcome.cookies.session.value).toMatch(/^[\w-]{43}$/);
	});

	it('ignores letter case and spaces around the email', async () => {
		await userWithPassword();
		expect(await signIn(' Malee.R@SSO-Test.Example ', PASSWORD)).toMatchObject({ code: 303 });
	});

	it('gives a wrong password, an unknown email and a user with no password the same refusal', async () => {
		await userWithPassword();
		const refusals = [
			await signIn(EMAIL, `${PASSWORD}x`),
			await signIn('nobody@sso-test.example', PASSWORD),
			await signIn(NO_PASSWORD, PASSWORD)
		];
		for (const [outcome, email] of [
			[refusals[0], EMAIL],
			[refusals[1], 'nobody@sso-test.example'],
			[refusals[2], NO_PASSWORD]
		] as const) {
			expect(outcome).toEqual({ code: 400, data: { reason: 'credentials', email }, cookies: {} });
		}
	});

	it('stores no plaintext token or password (NFR-01)', async () => {
		await userWithPassword();
		const { cookies } = await signIn(EMAIL, PASSWORD);
		const token = cookies.session.value;
		const dump = await database.asOwner(
			(sql) =>
				sql`SELECT s.*, u.password_hash FROM sessions s JOIN authorized_users u ON u.id = s.user_id`
		);
		expect(dump).toHaveLength(1);
		expect(JSON.stringify(dump)).not.toContain(token);
		expect(JSON.stringify(dump)).not.toContain(PASSWORD);
	});
});

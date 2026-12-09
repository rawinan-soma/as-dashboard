import { isActionFailure, isRedirect } from '@sveltejs/kit';
import { beforeEach, describe, expect, it } from 'vitest';
import { addUser, linkHolder } from '$lib/server/user-store';
import { actions, load } from './+page.server';
import { useTestDatabase } from '$lib/server/db/test-database';

type ActionEvent = Parameters<typeof actions.default>[0];

const EMAIL = 'malee.r@sso-test.example';
const GOOD = 'kp4-ralu-9xw';

async function issue(): Promise<string> {
	const result = await addUser(
		{ actor: 'admin@dev.local', now: new Date() },
		{ email: EMAIL, realName: 'มาลี', agency: 'สสอ.ทดสอบ', role: 'viewer' }
	);
	if (!result.ok) throw new Error('could not add the test user');
	return result.issued.token;
}

function cookieJar() {
	const set: Record<string, { value: string; options: object }> = {};
	return {
		set,
		cookies: {
			set: (name: string, value: string, options: object) => (set[name] = { value, options })
		}
	};
}

async function submit(token: string, password: string, confirm = password) {
	const form = new FormData();
	form.set('username', EMAIL);
	form.set('password', password);
	form.set('confirm', confirm);
	const request = new Request(`https://map.example.org/setup/${token}`, {
		method: 'POST',
		body: form
	});
	const jar = cookieJar();
	const event = { params: { token }, request, cookies: jar.cookies } as unknown as ActionEvent;
	try {
		const result: unknown = await actions.default(event);
		if (isActionFailure(result))
			return { code: result.status, data: result.data, cookies: jar.set };
		throw new Error(`Expected a failure or a redirect, got ${JSON.stringify(result)}`);
	} catch (thrown) {
		if (!isRedirect(thrown)) throw thrown;
		return { code: thrown.status, location: thrown.location, cookies: jar.set };
	}
}

const pageData = async (token: string) =>
	(await load({ params: { token } } as unknown as Parameters<typeof load>[0])) as {
		email: string | null;
	};

const database = useTestDatabase();

beforeEach(() => database.seedUsers());

describe('set-password page (FR-02)', () => {
	it('shows whose link it is, or no email for a link that does not work', async () => {
		expect((await pageData(await issue())).email).toBe(EMAIL);
		expect((await pageData('not-a-token')).email).toBeNull();
	});

	it('sets the password, uses up the link, and sends the email to sign-in for one minute', async () => {
		const token = await issue();
		const outcome = await submit(token, GOOD);
		expect(outcome).toMatchObject({ code: 303, location: '/login' });
		expect(outcome.cookies['password-set']).toMatchObject({
			value: EMAIL,
			options: { path: '/login', httpOnly: true, sameSite: 'lax', maxAge: 60 }
		});
		expect(await linkHolder(token, new Date())).toBeNull();
	});

	it('refuses a weak or mismatched password, keeps the link, and never echoes the password', async () => {
		const token = await issue();
		for (const [password, confirm, reason] of [
			['kp4-ralu-9x', 'kp4-ralu-9x', 'too-short'],
			['password1234', 'password1234', 'common'],
			[GOOD, `${GOOD}!`, 'mismatch']
		]) {
			const outcome = await submit(token, password, confirm);
			expect(outcome).toEqual({ code: 400, data: { reason }, cookies: {} });
		}
		expect(await linkHolder(token, new Date())).toBe(EMAIL);
	});

	it('refuses a used link with 410 before looking at the password', async () => {
		const token = await issue();
		await submit(token, GOOD);
		expect(await submit(token, 'short')).toEqual({
			code: 410,
			data: { reason: 'link' },
			cookies: {}
		});
	});
});

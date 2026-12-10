import { isActionFailure, isRedirect } from '@sveltejs/kit';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { dev } from '$app/environment';
import { useTestDatabase } from '$lib/server/db/test-database';
import { MINUTE_MS } from '$lib/server/sign-in-throttle';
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

/** The throttle lives for the whole file (TD-08), so each test signs in from IPs of its own. */
let ips = 0;
let ipA: string;
let ipB: string;
/** Addresses in one IPv6 /64, and in a second /64 next to it. */
let inNet: (host: string) => string;
let inOtherNet: (host: string) => string;
beforeEach(() => {
	ipA = `198.51.100.${++ips}`;
	ipB = `203.0.113.${ips}`;
	inNet = (host) => `2001:db8:${ips.toString(16)}:a::${host}`;
	inOtherNet = (host) => `2001:db8:${ips.toString(16)}:b::${host}`;
});

async function signIn(email: string, password: string, ip = ipA) {
	const form = new FormData();
	form.set('email', email);
	form.set('password', password);
	const set: Record<string, { value: string; options: object }> = {};
	const cookies = {
		set: (name: string, value: string, options: object) => (set[name] = { value, options })
	};
	const request = new Request('https://map.example.org/login', { method: 'POST', body: form });
	try {
		const event = { request, cookies, getClientAddress: () => ip };
		const result: unknown = await actions.default(event as unknown as ActionEvent);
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

describe('sign-in throttling (FR-04)', () => {
	const throttled = (email: string, waitMinutes: number) => ({
		code: 429,
		data: { reason: 'throttled', email, waitMinutes },
		cookies: {}
	});
	const wrong = (email = EMAIL, ip = ipA) => signIn(email, `${PASSWORD}x`, ip);

	beforeEach(() => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date('2026-03-01T02:00:00.000Z'));
	});
	afterEach(() => vi.useRealTimers());

	const later = (ms: number) => vi.setSystemTime(Date.now() + ms);
	const expectRightPasswordInAtExactly15Minutes = async () => {
		later(15 * MINUTE_MS - 1);
		expect(await signIn(EMAIL, PASSWORD)).toEqual(throttled(EMAIL, 1));
		later(1);
		expect(await signIn(EMAIL, PASSWORD)).toMatchObject({ code: 303, location: '/' });
	};

	it('blocks the pair at the 5th failure and says how many minutes to wait', async () => {
		await userWithPassword();
		for (let i = 0; i < 4; i += 1) {
			expect(await wrong()).toMatchObject({ code: 400, data: { reason: 'credentials' } });
			later(MINUTE_MS);
		}
		expect(await wrong()).toEqual(throttled(EMAIL, 15));
		later(4 * MINUTE_MS + 1);
		expect(await wrong(EMAIL.toUpperCase())).toEqual(throttled(EMAIL.toUpperCase(), 11));
	});

	it('does not block the same account from a different IP', async () => {
		await userWithPassword();
		for (let i = 0; i < 5; i += 1) await wrong();
		expect(await wrong(EMAIL, ipB)).toMatchObject({ code: 400, data: { reason: 'credentials' } });
		expect(await signIn(EMAIL, PASSWORD, ipB)).toMatchObject({ code: 303, location: '/' });
	});

	it('blocks an IP after 20 failures across different accounts', async () => {
		await userWithPassword();
		for (let i = 0; i < 19; i += 1) {
			const outcome = await wrong(`guess${i}@sso-test.example`);
			expect(outcome).toMatchObject({ code: 400, data: { reason: 'credentials' } });
		}
		expect(await wrong('guess19@sso-test.example')).toEqual(
			throttled('guess19@sso-test.example', 15)
		);
		expect(await signIn(EMAIL, PASSWORD)).toEqual(throttled(EMAIL, 15));
		expect(await signIn(EMAIL, PASSWORD, ipB)).toMatchObject({ code: 303 });
	});

	it('keeps a blocked IP out until exactly 15 minutes after its 20th failure', async () => {
		await userWithPassword();
		for (let i = 0; i < 20; i += 1) await wrong(`guess${i}@sso-test.example`);
		await expectRightPasswordInAtExactly15Minutes();
	});

	it('refuses the right password while blocked and lets it in at exactly 15 minutes', async () => {
		await userWithPassword();
		for (let i = 0; i < 5; i += 1) await wrong();
		expect(await signIn(EMAIL, PASSWORD)).toEqual(throttled(EMAIL, 15));
		await expectRightPasswordInAtExactly15Minutes();
	});

	it('logs nothing typed into a refused or throttled sign-in', async () => {
		await userWithPassword();
		const log = (['log', 'info', 'warn', 'error', 'debug'] as const).map((level) =>
			vi.spyOn(console, level).mockImplementation(() => {})
		);
		for (let i = 0; i < 6; i += 1) await wrong();
		expect(await signIn(EMAIL, PASSWORD)).toMatchObject({ code: 429 });
		expect(log.flatMap((spy) => spy.mock.calls)).toEqual([]);
		log.forEach((spy) => spy.mockRestore());
	});

	it('blocks the account from every address in an IPv6 /64 after 5 failures from 5 of them', async () => {
		await userWithPassword();
		for (const host of ['1', '2', 'beef', 'ffff:0:9']) {
			expect(await wrong(EMAIL, inNet(host))).toMatchObject({ code: 400 });
		}
		expect(await wrong(EMAIL, inNet('5').toUpperCase())).toEqual(throttled(EMAIL, 15));
		expect(await signIn(EMAIL, PASSWORD, inNet('77'))).toEqual(throttled(EMAIL, 15));
		expect(await signIn(EMAIL, PASSWORD, inOtherNet('1'))).toMatchObject({ code: 303 });
	});

	it('blocks every address in an IPv6 /64 after 20 failures across accounts from it', async () => {
		await userWithPassword();
		for (let i = 0; i < 19; i += 1) {
			const outcome = await wrong(`guess${i}@sso-test.example`, inNet(i.toString(16)));
			expect(outcome).toMatchObject({ code: 400, data: { reason: 'credentials' } });
		}
		expect(await wrong('guess19@sso-test.example', inNet('19'))).toEqual(
			throttled('guess19@sso-test.example', 15)
		);
		expect(await signIn(EMAIL, PASSWORD, inNet('abcd:1234'))).toEqual(throttled(EMAIL, 15));
		expect(await signIn(EMAIL, PASSWORD, inOtherNet('1'))).toMatchObject({ code: 303 });
	});

	it('counts an IPv4-mapped IPv6 address as its IPv4 address, apart from other IPv4 addresses', async () => {
		await userWithPassword();
		for (let i = 0; i < 4; i += 1) await wrong(EMAIL, i % 2 ? ipA : `::ffff:${ipA}`);
		expect(await wrong(EMAIL, `::FFFF:${ipA}`)).toEqual(throttled(EMAIL, 15));
		expect(await signIn(EMAIL, PASSWORD, ipA)).toEqual(throttled(EMAIL, 15));
		expect(await signIn(EMAIL, PASSWORD, ipB)).toMatchObject({ code: 303 });
	});

	it('counts only failures', async () => {
		await userWithPassword();
		for (let i = 0; i < 4; i += 1) await wrong();
		for (let i = 0; i < 3; i += 1)
			expect(await signIn(EMAIL, PASSWORD)).toMatchObject({ code: 303 });
		expect(await wrong()).toEqual(throttled(EMAIL, 15));
	});
});

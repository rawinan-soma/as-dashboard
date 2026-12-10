import { isHttpError, isRedirect, type RequestEvent } from '@sveltejs/kit';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useTestDatabase } from '$lib/server/db/test-database';
import { addUser, changeRole, issueLink, removeUser, useLink } from '$lib/server/user-store';
import { handle } from './hooks.server';
import { actions as loginActions } from './routes/(auth)/login/+page.server';

const ADMIN = 'admin@dev.local';
const EMAIL = 'malee.r@sso-test.example';
const PASSWORD = 'kp4-ralu-9xw';
const NEW_PASSWORD = 'tor8-wesi-2qm';
const HOUR = 60 * 60 * 1000;
const T0 = new Date('2026-03-02T01:00:00.000Z');

const context = () => ({ actor: ADMIN, now: new Date() });

/** Adds a viewer and sets their password through their link; returns their id. */
async function viewer(email = EMAIL, password = PASSWORD): Promise<number> {
	const added = await addUser(context(), {
		email,
		realName: 'มาลี',
		agency: 'สสอ.ทดสอบ',
		role: 'viewer'
	});
	if (!added.ok) throw new Error('could not add the test user');
	await useLink(added.issued.token, password, new Date());
	const [{ id }] = await database.asOwner(
		(sql) => sql`SELECT id::int FROM authorized_users WHERE email = ${email}`
	);
	return id as number;
}

/** Signs in through the sign-in action; returns the session cookie's value, or null if refused. */
async function signIn(email = EMAIL, password = PASSWORD): Promise<string | null> {
	const form = new FormData();
	form.set('email', email);
	form.set('password', password);
	let token: string | null = null;
	const cookies = { set: (_: string, value: string) => (token = value) };
	const request = new Request('https://map.example.org/login', { method: 'POST', body: form });
	try {
		await loginActions.default({ request, cookies, getClientAddress: () => '192.0.2.1' } as never);
	} catch (thrown) {
		if (!isRedirect(thrown)) throw thrown;
	}
	return token;
}

interface Visit {
	routeId: string | null;
	method?: string;
	isDataRequest?: boolean;
	cookie?: string;
}

type Answer =
	| { served: true; user: App.Locals['user']; cookieDeleted: boolean }
	| { redirect: string; cookieDeleted: boolean }
	| { status: number; cookieDeleted: boolean };

/** One request through the real `handle`, as SvelteKit calls it. */
async function visit({
	routeId,
	method = 'GET',
	isDataRequest = false,
	cookie
}: Visit): Promise<Answer> {
	let cookieDeleted = false;
	const locals = {} as App.Locals;
	const event = {
		route: { id: routeId },
		request: new Request('https://map.example.org/somewhere', { method }),
		isDataRequest,
		locals,
		cookies: {
			get: (name: string) => (name === 'session' ? cookie : undefined),
			delete: (name: string, options: { path: string }) =>
				(cookieDeleted = name === 'session' && options.path === '/')
		}
	} as unknown as RequestEvent;
	try {
		await handle({ event, resolve: async () => new Response('ok') });
		return { served: true, user: locals.user, cookieDeleted };
	} catch (thrown) {
		if (isRedirect(thrown)) return { redirect: thrown.location, cookieDeleted };
		if (isHttpError(thrown)) return { status: thrown.status, cookieDeleted };
		throw thrown;
	}
}

const MAP = '/(app)';
const USERS = '/(app)/admin/users';
const IMPORT_DOWNLOAD = '/(app)/admin/import/[id=integer]';
const TEMPLATE = '/(app)/admin/import/template';
const signedIn = (answer: Answer) => ('served' in answer ? answer.user : null);

const database = useTestDatabase();

beforeEach(async () => {
	vi.useFakeTimers({ toFake: ['Date'] });
	vi.setSystemTime(T0);
	await database.seedUsers();
});
afterEach(() => vi.useRealTimers());

describe('the Session guard without a valid session (FR-03)', () => {
	const pages = [MAP, USERS, '/(app)/admin/import', '/(app)/admin/audit', '/(app)/[...rest]', null];
	const refusedRequests: Visit[] = [
		{ routeId: USERS, method: 'POST' },
		{ routeId: '/(app)/admin/import', method: 'POST' },
		{ routeId: IMPORT_DOWNLOAD },
		{ routeId: TEMPLATE }
	];

	for (const cookie of [undefined, 'tampered-token']) {
		const label = cookie ? 'with a tampered cookie' : 'without a cookie';

		it(`sends every page and its client-navigation data to sign-in, ${label}`, async () => {
			for (const routeId of pages) {
				for (const isDataRequest of [false, true]) {
					expect(await visit({ routeId, isDataRequest, cookie }), `${routeId}`).toEqual({
						redirect: '/login',
						cookieDeleted: cookie !== undefined
					});
				}
			}
		});

		it(`refuses admin actions, the import download and the template download, ${label}`, async () => {
			for (const request of refusedRequests) {
				expect(await visit({ ...request, cookie }), `${request.method} ${request.routeId}`).toEqual(
					{
						status: 401,
						cookieDeleted: cookie !== undefined
					}
				);
			}
		});

		it(`serves only sign-in and the set-password page, ${label}`, async () => {
			for (const routeId of ['/(auth)/login', '/(auth)/setup/[token]']) {
				for (const method of ['GET', 'POST']) {
					expect(await visit({ routeId, method, cookie })).toMatchObject({
						served: true,
						user: null
					});
				}
			}
		});
	}

	it('refuses a stored token hash presented as the cookie (NFR-01)', async () => {
		await viewer();
		const token = await signIn();
		expect(token).not.toBeNull();
		const [{ token_hash: stored }] = await database.asOwner(
			(sql) => sql`SELECT token_hash FROM sessions`
		);
		expect(await visit({ routeId: MAP, cookie: stored as string })).toEqual({
			redirect: '/login',
			cookieDeleted: true
		});
		expect(signedIn(await visit({ routeId: MAP, cookie: token! }))).toMatchObject({ email: EMAIL });
	});
});

describe('a signed-in session (FR-03)', () => {
	it('serves the map with the user and role read from the database', async () => {
		const id = await viewer();
		const cookie = (await signIn())!;
		expect(await visit({ routeId: MAP, cookie })).toEqual({
			served: true,
			user: { id, email: EMAIL, role: 'viewer' },
			cookieDeleted: false
		});
		expect(await visit({ routeId: USERS, method: 'POST', cookie })).toMatchObject({ status: 403 });
	});

	it('ends after 8 hours without a request, and just under keeps it going', async () => {
		await viewer();
		const cookie = (await signIn())!;
		vi.setSystemTime(T0.getTime() + 8 * HOUR - 1);
		expect(signedIn(await visit({ routeId: MAP, cookie }))).not.toBeNull();
		vi.setSystemTime(T0.getTime() + 16 * HOUR - 2);
		expect(signedIn(await visit({ routeId: MAP, cookie }))).not.toBeNull();
		vi.setSystemTime(T0.getTime() + 24 * HOUR - 2);
		expect(await visit({ routeId: MAP, cookie })).toEqual({
			redirect: '/login',
			cookieDeleted: true
		});
		expect(await database.asOwner((sql) => sql`SELECT * FROM sessions`)).toHaveLength(0);
	});

	it('ends 7 days after sign-in even when used every hour', async () => {
		await viewer();
		const cookie = (await signIn())!;
		const week = 7 * 24 * HOUR;
		for (let at = 7 * HOUR; at < week; at += 7 * HOUR) {
			vi.setSystemTime(T0.getTime() + at);
			expect(signedIn(await visit({ routeId: MAP, cookie })), `at ${at / HOUR} h`).not.toBeNull();
		}
		vi.setSystemTime(T0.getTime() + week - 1);
		expect(signedIn(await visit({ routeId: MAP, cookie }))).not.toBeNull();
		vi.setSystemTime(T0.getTime() + week);
		expect(await visit({ routeId: MAP, cookie })).toEqual({
			redirect: '/login',
			cookieDeleted: true
		});
	});

	it('deletes every expired session when a new one is created', async () => {
		await viewer();
		await signIn();
		vi.setSystemTime(T0.getTime() + 8 * HOUR);
		await signIn();
		expect(await database.asOwner((sql) => sql`SELECT created_at FROM sessions`)).toEqual([
			{ created_at: new Date(T0.getTime() + 8 * HOUR) }
		]);
	});

	it('deletes a session 7 days old when a new one is created, even if it was used just now', async () => {
		await viewer();
		const cookie = (await signIn())!;
		const week = 7 * 24 * HOUR;
		for (let at = 7 * HOUR; at < week; at += 7 * HOUR) {
			vi.setSystemTime(T0.getTime() + at);
			await visit({ routeId: MAP, cookie });
		}
		vi.setSystemTime(T0.getTime() + week);
		await signIn();
		expect(await database.asOwner((sql) => sql`SELECT created_at FROM sessions`)).toEqual([
			{ created_at: new Date(T0.getTime() + week) }
		]);
	});

	it('ends on the next request once the user is removed', async () => {
		const id = await viewer();
		const cookie = (await signIn())!;
		expect(await removeUser(context(), id)).toEqual({ ok: true });
		expect(await visit({ routeId: MAP, cookie })).toEqual({
			redirect: '/login',
			cookieDeleted: true
		});
	});

	it('takes a role change on the next request', async () => {
		const id = await viewer();
		const cookie = (await signIn())!;
		expect(await visit({ routeId: USERS, method: 'POST', cookie })).toMatchObject({ status: 403 });
		await changeRole(context(), id, 'admin');
		expect(await visit({ routeId: USERS, method: 'POST', cookie })).toMatchObject({
			served: true,
			user: { role: 'admin' }
		});
		await changeRole(context(), id, 'viewer');
		expect(await visit({ routeId: TEMPLATE, cookie })).toMatchObject({ status: 403 });
	});
});

describe('setting a password through a link (FR-02)', () => {
	it('ends every session of the user, and the old password works until the new link is used', async () => {
		const id = await viewer();
		const other = await viewer('somchai.k@sso-test.example');
		const first = (await signIn())!;
		const second = (await signIn())!;
		const bystander = (await signIn('somchai.k@sso-test.example'))!;

		const issued = await issueLink(context(), id);
		if (!issued.ok) throw new Error('could not issue a link');
		expect(await signIn()).not.toBeNull();
		expect(signedIn(await visit({ routeId: MAP, cookie: first }))).not.toBeNull();

		expect(await useLink(issued.issued.token, NEW_PASSWORD, new Date())).toBe(EMAIL);
		for (const cookie of [first, second]) {
			expect(await visit({ routeId: MAP, cookie })).toEqual({
				redirect: '/login',
				cookieDeleted: true
			});
		}
		expect(signedIn(await visit({ routeId: MAP, cookie: bystander }))).toMatchObject({ id: other });
		expect(await signIn(EMAIL, PASSWORD)).toBeNull();
		expect(await signIn(EMAIL, NEW_PASSWORD)).not.toBeNull();
	});
});

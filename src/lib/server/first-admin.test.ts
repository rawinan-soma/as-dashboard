import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { beforeEach, describe, expect, it } from 'vitest';
import { useTestDatabase } from './db/test-database';
import { requireOrigin } from './setup-link';
import { signIn } from './session';
import { linkHolder, useLink } from './user-store';

const database = useTestDatabase();

const ORIGIN = 'https://as.example.org';
const NEW_ADMIN = 'first.admin@ssj-cr.example';
const SEED_ADMIN = 'kanokwan.s@ssj-cr.example';
const SEED_VIEWER = 'prasert.j@sso-wc.example';
const PASSWORD = 'kp4-ralu-9xw-first';
const LINK = new RegExp(`^${ORIGIN.replace(/\./g, '\\.')}/setup/([A-Za-z0-9_-]{43})\\n$`);

interface Run {
	code: number;
	stdout: string;
	stderr: string;
}

/** Runs the real `pnpm admin:create` command, as the operator runs it in the app container. */
async function command(args: string[], env: Record<string, string | undefined> = {}): Promise<Run> {
	const fullEnv: NodeJS.ProcessEnv = {
		...process.env,
		ORIGIN,
		DATABASE_URL: database.appUrl(),
		...env
	};
	for (const [key, value] of Object.entries(fullEnv)) if (value === undefined) delete fullEnv[key];
	try {
		const { stdout, stderr } = await promisify(execFile)(
			process.execPath,
			['src/lib/server/db/cli/create-admin.ts', ...args],
			{ env: fullEnv }
		);
		return { code: 0, stdout, stderr };
	} catch (failed) {
		const { code, stdout, stderr } = failed as Run;
		return { code, stdout, stderr };
	}
}

/** The link's token, after checking stdout holds the link and nothing else, and stderr no token. */
function tokenOf(run: Run): string {
	expect(run.code, run.stderr).toBe(0);
	const token = run.stdout.match(LINK)?.[1];
	expect(token, `stdout is the link alone: ${JSON.stringify(run.stdout)}`).toBeDefined();
	expect(run.stderr).not.toContain(token);
	return token!;
}

const table = (name: 'authorized_users' | 'audit_log' | 'password_setup_links') =>
	database.asOwner((sql) => sql.unsafe(`SELECT * FROM ${name} ORDER BY 1`));

const emptyUsers = () =>
	database.asOwner(
		(sql) => sql`TRUNCATE authorized_users, password_setup_links, sessions RESTART IDENTITY`
	);

describe('the first-admin command (FR-09)', () => {
	beforeEach(() => database.seedUsers());

	it('on an empty database creates an admin whose link sets a password that signs in', async () => {
		await emptyUsers();
		const run = await command([` ${NEW_ADMIN.toUpperCase()} `]);
		const token = tokenOf(run);
		expect(run.stderr).toContain(`Created ${NEW_ADMIN} as the first admin`);
		expect(await table('authorized_users')).toMatchObject([
			{ email: NEW_ADMIN, role: 'admin', real_name: null, agency: null, password_hash: null }
		]);

		const now = new Date();
		expect(await linkHolder(token, now)).toBe(NEW_ADMIN);
		expect(await useLink(token, PASSWORD, now)).toBe(NEW_ADMIN);
		expect(await signIn(NEW_ADMIN, PASSWORD, now)).toMatchObject({
			user: { email: NEW_ADMIN, role: 'admin' }
		});
	});

	it('for an existing admin prints a new link and the old link stops working', async () => {
		const first = tokenOf(await command([SEED_ADMIN]));
		const run = await command([SEED_ADMIN]);
		const second = tokenOf(run);
		expect(run.stderr).toContain(`Issued a new link for the admin ${SEED_ADMIN}`);
		expect(second).not.toBe(first);
		const now = new Date();
		expect(await linkHolder(first, now)).toBeNull();
		expect(await useLink(first, PASSWORD, now)).toBeNull();
		expect(await useLink(second, PASSWORD, now)).toBe(SEED_ADMIN);
		expect(await signIn(SEED_ADMIN, PASSWORD, now)).not.toBeNull();
	});

	it.each(['first last@agency.example', 'a@b@c'])(
		'issues a new link for an admin whose email the Users page accepts, such as %s',
		async (email) => {
			await database.asOwner(
				(sql) => sql`UPDATE authorized_users SET email = ${email} WHERE email = ${SEED_ADMIN}`
			);
			const run = await command([email.toUpperCase()]);
			const token = tokenOf(run);
			expect(run.stderr).toContain(`Issued a new link for the admin ${email}`);
			expect(await linkHolder(token, new Date())).toBe(email);
		}
	);

	it.each([
		['a viewer’s email', SEED_VIEWER, `Refused: ${SEED_VIEWER} is a viewer`],
		['a new email when an admin exists', NEW_ADMIN, 'Refused: an admin already exists'],
		['something that is not an email', 'not-an-email', 'is not an email address']
	])('refuses %s and changes nothing', async (_, email, message) => {
		const users = await table('authorized_users');
		const links = await table('password_setup_links');
		const run = await command([email]);
		expect(run).toMatchObject({ code: 1, stdout: '' });
		expect(run.stderr).toContain(message);
		expect(await table('authorized_users')).toEqual(users);
		expect(await table('password_setup_links')).toEqual(links);
	});

	it('writes no audit entry when it creates an admin or issues a link (OQ-07)', async () => {
		const audit = await table('audit_log');
		tokenOf(await command([SEED_ADMIN]));
		await emptyUsers();
		tokenOf(await command([NEW_ADMIN]));
		expect(await table('audit_log')).toEqual(audit);
	});

	it.each([
		['ORIGIN', { ORIGIN: undefined }, 'ORIGIN is not set'],
		['ORIGIN', { ORIGIN: 'as.example.org' }, 'ORIGIN must be the app’s public http(s) URL'],
		['DATABASE_URL', { DATABASE_URL: undefined }, 'DATABASE_URL is not set'],
		['DATABASE_URL', { DATABASE_URL: '' }, 'DATABASE_URL is not set']
	])('fails clearly without a usable %s and changes nothing', async (_, env, message) => {
		await emptyUsers();
		const run = await command([NEW_ADMIN], env);
		expect(run).toMatchObject({ code: 2, stdout: '' });
		expect(run.stderr).toContain(message);
		expect(await table('authorized_users')).toEqual([]);
	});

	it('names both missing variables at once, and its usage without an email', async () => {
		const both = await command([NEW_ADMIN], { ORIGIN: undefined, DATABASE_URL: undefined });
		expect(both.code).toBe(2);
		expect(both.stderr).toMatch(/ORIGIN is not set[\s\S]*DATABASE_URL is not set/);
		expect(await command([])).toMatchObject({
			code: 2,
			stdout: '',
			stderr: 'Usage: create-admin <email>\n'
		});
	});

	it('builds the link from the origin alone, without a path or trailing slash', async () => {
		const run = await command([SEED_ADMIN], { ORIGIN: `${ORIGIN}/` });
		tokenOf(run);
	});
});

describe('requireOrigin', () => {
	it('gives the bare origin of an http or https URL', () => {
		expect(requireOrigin({ ORIGIN: 'https://as.example.org/' })).toBe('https://as.example.org');
		expect(requireOrigin({ ORIGIN: 'http://127.0.0.1:5301/x?y' })).toBe('http://127.0.0.1:5301');
	});

	it.each([
		[undefined, 'ORIGIN is not set'],
		['', 'ORIGIN is not set'],
		['as.example.org', 'ORIGIN must be the app’s public http(s) URL'],
		['ftp://as.example.org', 'ORIGIN must be the app’s public http(s) URL']
	])('refuses %j', (origin, message) => {
		expect(() => requireOrigin({ ORIGIN: origin })).toThrow(message);
	});
});

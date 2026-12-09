/**
 * The development PostgreSQL on this machine, for the unit tests, the verify skill and the e2e suite
 * (tests/e2e), which create and drop databases on it. The verify skill and the e2e suite run the
 * real migrate and seed commands on a database of their own and give two seed users made-up
 * passwords. All of them refuse any server that is not on this machine.
 */
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { hash } from '@node-rs/argon2';
import postgres from 'postgres';

const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]']);

/** The owner and app URLs from the environment (`.env`), on this machine only. */
export function localUrls(): { owner: URL; app: URL } {
	const { MIGRATE_DATABASE_URL: owner, DATABASE_URL: app } = process.env;
	if (!owner || !app) {
		throw new Error(
			'Set MIGRATE_DATABASE_URL and DATABASE_URL: docker compose -f compose.dev.yaml up -d --wait, then copy .env.example to .env'
		);
	}
	const urls = { owner: new URL(owner), app: new URL(app) };
	for (const url of Object.values(urls)) {
		if (!LOOPBACK.has(url.hostname)) {
			throw new Error(
				`Refusing ${url.host}: this creates and drops databases, so only on localhost`
			);
		}
	}
	return urls;
}

/** The same server and role, on another database. */
export function withDatabase(url: URL, name: string): string {
	const next = new URL(url);
	next.pathname = `/${name}`;
	return next.toString();
}

/** Runs `run` as the schema owner on `database` (by default the server's `postgres` database). */
export async function asOwner<T>(
	run: (sql: postgres.Sql) => Promise<T>,
	database = 'postgres'
): Promise<T> {
	const sql = postgres(withDatabase(localUrls().owner, database), {
		max: 1,
		onnotice: () => {}
	});
	try {
		return await run(sql);
	} finally {
		await sql.end();
	}
}

/** Who signs in on a seeded database: seed users' emails with made-up passwords. */
export type Account = { email: string; password: string };

const cli = (script: string, env: Record<string, string>) =>
	execFileSync(process.execPath, [join(import.meta.dirname, 'cli', script)], {
		env: { ...process.env, ...env },
		stdio: ['ignore', 'ignore', 'inherit']
	});

const checkName = (name: string) => {
	if (!/^[a-z][a-z0-9_]*$/.test(name)) throw new Error(`not a database name: ${name}`);
	return name;
};

export async function dropDatabase(name: string): Promise<void> {
	await asOwner((sql) => sql.unsafe(`DROP DATABASE IF EXISTS ${checkName(name)} WITH (FORCE)`));
}

/** Creates `name` fresh and runs the real migration command on it. */
export async function createDatabase(name: string): Promise<void> {
	await dropDatabase(name);
	await asOwner((sql) => sql.unsafe(`CREATE DATABASE ${checkName(name)}`));
	cli('migrate.ts', { MIGRATE_DATABASE_URL: withDatabase(localUrls().owner, name) });
}

/**
 * Runs the real seed command on `database`, then gives each account its password, or with `'none'`
 * deletes every user, as on a fresh install.
 */
export async function seedDatabase(database: string, accounts: Account[] | 'none'): Promise<void> {
	cli('seed.ts', { DATABASE_URL: withDatabase(localUrls().app, database) });
	await asOwner(async (sql) => {
		if (accounts === 'none') {
			await sql`TRUNCATE authorized_users, password_setup_links, sessions RESTART IDENTITY`;
			return;
		}
		for (const { email, password } of accounts) {
			const [user] =
				await sql`UPDATE authorized_users SET password_hash = ${await hash(password)} WHERE email = ${email} RETURNING id`;
			if (!user) throw new Error(`the seed has no ${email}`);
		}
	}, database);
}

/**
 * Vitest global setup for the test database harness (TD-16): migrates a template database once per
 * run. `useTestDatabase` in `test-database.ts` clones it for each test.
 */
import postgres from 'postgres';
import { runMigrations } from './migrate.ts';

export const TEMPLATE = 'as_dashboard_test_template';
const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]']);

/** The owner and app URLs from `.env`, refusing any server but this machine's. */
export function baseUrls(): { owner: URL; app: URL } {
	const { MIGRATE_DATABASE_URL: owner, DATABASE_URL: app } = process.env;
	if (!owner || !app) {
		throw new Error(
			'Tests need PostgreSQL: docker compose -f compose.dev.yaml up -d --wait, then copy .env.example to .env'
		);
	}
	const urls = { owner: new URL(owner), app: new URL(app) };
	for (const url of Object.values(urls)) {
		if (!LOOPBACK.has(url.hostname)) {
			throw new Error(
				`Tests create and drop databases, so they run only on localhost, not ${url.host}`
			);
		}
	}
	return urls;
}

export const withDatabase = (url: URL, name: string) => {
	const next = new URL(url);
	next.pathname = `/${name}`;
	return next.toString();
};

export async function asOwner<T>(run: (sql: postgres.Sql) => Promise<T>, database = 'postgres') {
	const sql = postgres(withDatabase(baseUrls().owner, database), { max: 1, onnotice: () => {} });
	try {
		return await run(sql);
	} finally {
		await sql.end();
	}
}

/** Vitest global setup: a freshly migrated template for this run. */
export async function setup(): Promise<void> {
	const { owner, app } = baseUrls();
	await asOwner(async (sql) => {
		await sql.unsafe(`DROP DATABASE IF EXISTS ${TEMPLATE} WITH (FORCE)`);
		await sql.unsafe(`CREATE DATABASE ${TEMPLATE}`);
	});
	await runMigrations(withDatabase(owner, TEMPLATE), app.toString());
}

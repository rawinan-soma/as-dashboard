/**
 * One connection pool for the whole server, opened on first use from `DATABASE_URL`, which names
 * the app's own role (never the schema owner).
 */
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema.ts';

export type Database = PostgresJsDatabase<typeof schema>;
export type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];
/** The pool or an open transaction: a writer runs inside whichever its caller gives it. */
export type Executor = Database | Transaction;

/** One consistent read: a reader never sees half of a transaction that commits meanwhile. */
export const READ_SNAPSHOT = {
	isolationLevel: 'repeatable read',
	accessMode: 'read only'
} as const;

let open: { client: postgres.Sql; db: Database } | null = null;

/**
 * `DATABASE_URL`, or a throw naming what is wrong. The server calls it at start, so it refuses to
 * start without a usable URL (#23) instead of failing on the first page that reads data.
 */
export function requireDatabaseUrl(env: Record<string, string | undefined> = process.env): string {
	const url = env.DATABASE_URL;
	if (!url) throw new Error('DATABASE_URL is not set; see .env.example');
	let parsed: URL;
	try {
		parsed = new URL(url);
	} catch {
		throw new Error('DATABASE_URL is not a URL; see .env.example');
	}
	if (!['postgres:', 'postgresql:'].includes(parsed.protocol)) {
		throw new Error(`DATABASE_URL must be a postgres:// URL, not ${parsed.protocol}`);
	}
	return url;
}

export function connect(url: string, options: postgres.Options<never> = {}) {
	const client = postgres(url, { onnotice: () => {}, ...options });
	return { client, db: drizzle(client, { schema }) };
}

export function db(): Database {
	open ??= connect(requireDatabaseUrl());
	return open.db;
}

/** Ends the pool; the next `db()` opens a new one from the current `DATABASE_URL`. */
export async function closeDb(): Promise<void> {
	const closing = open;
	open = null;
	await closing?.client.end();
}

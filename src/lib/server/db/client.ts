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

let open: { client: postgres.Sql; db: Database } | null = null;

export function connect(url: string, options: postgres.Options<never> = {}) {
	const client = postgres(url, { onnotice: () => {}, ...options });
	return { client, db: drizzle(client, { schema }) };
}

export function db(): Database {
	if (!open) {
		const url = process.env.DATABASE_URL;
		if (!url) throw new Error('DATABASE_URL is not set; see .env.example');
		open = connect(url);
	}
	return open.db;
}

/** Ends the pool; the next `db()` opens a new one from the current `DATABASE_URL`. */
export async function closeDb(): Promise<void> {
	const closing = open;
	open = null;
	await closing?.client.end();
}

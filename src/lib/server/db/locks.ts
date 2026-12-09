/**
 * Every advisory lock the app takes, in the two-key form `pg_advisory_xact_lock(namespace, key)`.
 * The namespace keeps the app's keys apart from any other user of the database, and each lock gets
 * one line here, so two features cannot pick the same key by accident.
 */
import { sql } from 'drizzle-orm';
import type { Executor } from './client.ts';

/** "AS" in ASCII: as-dashboard's own namespace. */
const NAMESPACE = 0x4153;

const KEYS = {
	/** Imports run one after another (Backend Schema §5). */
	import: 1,
	/** First-admin commands run one after another, so two cannot both find no admin (FR-09). */
	firstAdmin: 2
} as const;

/** Waits for the lock; PostgreSQL releases it when the caller's transaction ends. */
export async function lockForTransaction(tx: Executor, lock: keyof typeof KEYS): Promise<void> {
	await tx.execute(sql`SELECT pg_advisory_xact_lock(${NAMESPACE}::int, ${KEYS[lock]}::int)`);
}

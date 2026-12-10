/**
 * Each test gets its own clone of the migrated template, and the app connects to it as the app
 * role, as in production (TD-16).
 */
import postgres from 'postgres';
import { afterEach, beforeEach } from 'vitest';
import { closeDb, db } from './client.ts';
import { asOwner, localUrls, withDatabase } from './local.ts';
import { seedUsers } from './seed.ts';
import { TEMPLATE } from './testing.ts';

let created = 0;

/** `locals` as the Session guard sets them for a signed-in admin, for tests that call a route. */
export const adminLocals = (email: string): App.Locals => ({
	user: { id: 1, email, role: 'admin' }
});

export interface TestDatabase {
	/** Runs SQL on this test's database as the schema owner, for setup the app role may not do. */
	asOwner<T>(run: (sql: postgres.Sql) => Promise<T>): Promise<T>;
	/** This test's database as the app role, outside the app's own pool. */
	appUrl(): string;
	/** This test's database as the schema owner. */
	ownerUrl(): string;
	/** Makes every later audit insert fail inside PostgreSQL, as a broken write would. */
	refuseAuditInserts(): Promise<void>;
	/**
	 * Replaces the users with the seed users, ids 1 to 10 again, links timed from `now`. The audit
	 * log is left as it is: it is append-only even here.
	 */
	seedUsers(now?: Date): Promise<void>;
	/**
	 * Holds every audit insert until `release`, by taking `audit_log` in EXCLUSIVE mode on a
	 * connection of its own. A change then stops at its audit insert with its row locks held.
	 */
	holdAuditInserts(): Promise<AuditHold>;
	/**
	 * The same hold on `password_setup_links`. A first-admin command writes no audit entry; this
	 * stops it at its link write, after it decided, with its locks held.
	 */
	holdLinkWrites(): Promise<AuditHold>;
}

export interface AuditHold {
	/** Resolves once `count` of the app's connections to this database wait for a lock. */
	waitForBlocked(count: number): Promise<void>;
	/** How many of the app's connections to this database wait for a lock now. */
	blocked(): Promise<number>;
	release(): Promise<void>;
}

/** Gives every test in the file its own migrated, empty database. */
export function useTestDatabase(): TestDatabase {
	let name = '';
	beforeEach(async () => {
		name = `as_dashboard_test_${process.pid}_${++created}`;
		await asOwner((sql) => sql.unsafe(`CREATE DATABASE ${name} TEMPLATE ${TEMPLATE}`));
		await closeDb();
		process.env.DATABASE_URL = withDatabase(localUrls().app, name);
	});
	afterEach(async () => {
		await closeDb();
		await asOwner((sql) => sql.unsafe(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`));
	});
	return {
		asOwner: (run) => asOwner(run, name),
		appUrl: () => withDatabase(localUrls().app, name),
		ownerUrl: () => withDatabase(localUrls().owner, name),
		refuseAuditInserts: async () => {
			await asOwner(
				(sql) =>
					sql`
					CREATE FUNCTION refuse_audit_insert() RETURNS trigger LANGUAGE plpgsql AS $$
					BEGIN RAISE EXCEPTION 'audit insert refused for the test'; END $$;
					CREATE TRIGGER refuse_audit_insert BEFORE INSERT ON audit_log
						FOR EACH ROW EXECUTE FUNCTION refuse_audit_insert();`.simple(),
				name
			);
		},
		seedUsers: async (now = new Date()) => {
			await asOwner(
				(sql) => sql`TRUNCATE authorized_users, password_setup_links, sessions RESTART IDENTITY`,
				name
			);
			await seedUsers(db(), now);
		},
		holdAuditInserts: () => holdWrites(withDatabase(localUrls().owner, name), 'audit_log'),
		holdLinkWrites: () => holdWrites(withDatabase(localUrls().owner, name), 'password_setup_links')
	};
}

async function holdWrites(
	ownerUrl: string,
	table: 'audit_log' | 'password_setup_links'
): Promise<AuditHold> {
	const holder = postgres(ownerUrl, { max: 1, onnotice: () => {} });
	const watcher = postgres(ownerUrl, { max: 1, onnotice: () => {} });
	let release!: () => void;
	const released = new Promise<void>((resolve) => (release = resolve));
	let locked!: () => void;
	const lockTaken = new Promise<void>((resolve) => (locked = resolve));
	const holding = holder.begin(async (tx) => {
		await tx.unsafe(`LOCK TABLE ${table} IN EXCLUSIVE MODE`);
		locked();
		await released;
	});
	await Promise.race([lockTaken, holding]);
	const blocked = async () => {
		const [{ waiting }] = await watcher<{ waiting: number }[]>`
			SELECT count(DISTINCT l.pid)::int AS waiting
			FROM pg_locks l JOIN pg_stat_activity a ON a.pid = l.pid
			WHERE NOT l.granted AND a.datname = current_database() AND a.pid <> pg_backend_pid()`;
		return waiting;
	};
	return {
		blocked,
		waitForBlocked: async (count) => {
			for (let tries = 0; (await blocked()) !== count; tries++) {
				if (tries > 500) throw new Error(`expected ${count} blocked connections`);
				await new Promise((resolve) => setTimeout(resolve, 10));
			}
		},
		release: async () => {
			release();
			await holding;
			await Promise.all([holder.end(), watcher.end()]);
		}
	};
}

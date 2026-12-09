/**
 * Each test gets its own clone of the migrated template, and the app connects to it as the app
 * role, as in production (TD-16).
 */
import type postgres from 'postgres';
import { afterEach, beforeEach } from 'vitest';
import { closeDb } from './client.ts';
import { asOwner, localUrls, withDatabase } from './local.ts';
import { TEMPLATE } from './testing.ts';

let created = 0;

export interface TestDatabase {
	/** Runs SQL on this test's database as the schema owner, for setup the app role may not do. */
	asOwner<T>(run: (sql: postgres.Sql) => Promise<T>): Promise<T>;
	/** This test's database as the app role, outside the app's own pool. */
	appUrl(): string;
	/** This test's database as the schema owner. */
	ownerUrl(): string;
	/** Makes every later audit insert fail inside PostgreSQL, as a broken write would. */
	refuseAuditInserts(): Promise<void>;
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
		}
	};
}

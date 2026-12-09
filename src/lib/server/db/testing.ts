/**
 * Vitest global setup for the test database harness (TD-16): migrates a template database once per
 * run. `useTestDatabase` in `test-database.ts` clones it for each test.
 */
import { asOwner, localUrls, withDatabase } from './local.ts';
import { runMigrations } from './migrate.ts';

export const TEMPLATE = 'as_dashboard_test_template';

export async function setup(): Promise<void> {
	await asOwner(async (sql) => {
		await sql.unsafe(`DROP DATABASE IF EXISTS ${TEMPLATE} WITH (FORCE)`);
		await sql.unsafe(`CREATE DATABASE ${TEMPLATE}`);
	});
	await runMigrations(withDatabase(localUrls().owner, TEMPLATE));
}

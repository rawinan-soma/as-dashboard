/**
 * Applies the committed migrations in `drizzle/` as the schema owner, then lets the app role
 * (created by migration 0001) sign in with the password in `DATABASE_URL` (TD-05, OQ-43).
 */
import { fileURLToPath } from 'node:url';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { connect } from './client.ts';

export const APP_ROLE = 'as_dashboard_app';

export const MIGRATIONS = fileURLToPath(new URL('../../../../drizzle', import.meta.url));

/** The app role's password from `DATABASE_URL`, which must name that role. */
export function appPassword(appUrl: string): string {
	const url = new URL(appUrl);
	if (decodeURIComponent(url.username) !== APP_ROLE) {
		throw new Error(`DATABASE_URL must sign in as ${APP_ROLE}, not "${url.username}"`);
	}
	if (url.password === '') throw new Error('DATABASE_URL has no password for the app role');
	return decodeURIComponent(url.password);
}

export async function runMigrations(
	ownerUrl: string,
	appUrl: string,
	migrationsFolder = MIGRATIONS
): Promise<void> {
	const password = appPassword(appUrl);
	const { client, db } = connect(ownerUrl, { max: 1 });
	try {
		await migrate(db, { migrationsFolder });
		// ALTER ROLE takes no bind parameters, so PostgreSQL quotes the password itself.
		const [{ statement }] = await client<{ statement: string }[]>`
			SELECT format('ALTER ROLE %I WITH LOGIN PASSWORD %L', ${APP_ROLE}::text, ${password}::text) AS statement`;
		await client.unsafe(statement);
	} finally {
		await client.end();
	}
}

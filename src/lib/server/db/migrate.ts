/**
 * Applies the committed migrations in `drizzle/` as the schema owner (TD-05). The app role they
 * grant to is created with its password by the database's init step, not here (#23).
 */
import { fileURLToPath } from 'node:url';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { connect } from './client.ts';

export const MIGRATIONS = fileURLToPath(new URL('../../../../drizzle', import.meta.url));

export async function runMigrations(
	ownerUrl: string,
	migrationsFolder = MIGRATIONS
): Promise<void> {
	const { client, db } = connect(ownerUrl, { max: 1 });
	try {
		await migrate(db, { migrationsFolder });
	} finally {
		await client.end();
	}
}

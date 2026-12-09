/**
 * `pnpm db:migrate`: the migration runner (TD-05). It signs in as the schema owner only. It exits
 * non-zero when any migration fails, so the app does not start on a half-migrated database (NFR-09).
 */
import { runMigrations } from '../migrate.ts';

const ownerUrl = process.env.MIGRATE_DATABASE_URL;
if (!ownerUrl) {
	console.error('Set MIGRATE_DATABASE_URL (the schema owner)');
	process.exit(2);
}
try {
	await runMigrations(ownerUrl, process.env.MIGRATIONS_FOLDER);
	console.log('Migrations applied');
} catch (cause) {
	console.error('Migration failed', cause);
	process.exit(1);
}

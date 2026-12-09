/**
 * `pnpm db:migrate`: the migration runner (TD-05). Exits non-zero when any migration fails, so the
 * app does not start on a half-migrated database (NFR-09).
 */
import { runMigrations } from '../migrate.ts';

const { MIGRATE_DATABASE_URL: ownerUrl, DATABASE_URL: appUrl } = process.env;
if (!ownerUrl || !appUrl) {
	console.error('Set MIGRATE_DATABASE_URL (schema owner) and DATABASE_URL (app role)');
	process.exit(2);
}
try {
	await runMigrations(ownerUrl, appUrl, process.env.MIGRATIONS_FOLDER);
	console.log('Migrations applied');
} catch (cause) {
	console.error('Migration failed', cause);
	process.exit(1);
}

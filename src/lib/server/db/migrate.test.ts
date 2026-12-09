import { execFile } from 'node:child_process';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { afterEach, describe, expect, it } from 'vitest';
import { MIGRATIONS } from './migrate';
import { useTestDatabase } from './test-database';

const database = useTestDatabase();

/** Runs the real `pnpm db:migrate` command against this test's (already migrated) database. */
async function migrateCommand(migrationsFolder = MIGRATIONS) {
	try {
		const { stdout } = await promisify(execFile)(
			process.execPath,
			['src/lib/server/db/cli/migrate.ts'],
			{
				env: {
					...process.env,
					MIGRATE_DATABASE_URL: database.ownerUrl(),
					DATABASE_URL: database.appUrl(),
					MIGRATIONS_FOLDER: migrationsFolder
				}
			}
		);
		return { code: 0, output: stdout };
	} catch (failed) {
		const { code, stderr } = failed as { code: number; stderr: string };
		return { code, output: stderr };
	}
}

let scratch: string | null = null;
afterEach(async () => {
	if (scratch) await rm(scratch, { recursive: true, force: true });
	scratch = null;
});

/** The committed migrations plus one more, written by the test. */
async function withExtraMigration(statements: string): Promise<string> {
	scratch = await mkdtemp(join(tmpdir(), 'as-dashboard-migrations-'));
	await cp(MIGRATIONS, scratch, { recursive: true });
	const journalPath = join(scratch, 'meta', '_journal.json');
	const journal = JSON.parse(await readFile(journalPath, 'utf8'));
	const last = journal.entries.at(-1);
	journal.entries.push({ ...last, idx: last.idx + 1, when: last.when + 1, tag: '9999_test' });
	await writeFile(journalPath, JSON.stringify(journal));
	await writeFile(join(scratch, '9999_test.sql'), statements);
	return scratch;
}

const tableExists = (name: string) =>
	database.asOwner(async (sql) => (await sql`SELECT to_regclass(${name}) AS t`)[0].t !== null);

describe('migration runner (TD-05, NFR-09)', () => {
	it('exits 0 when every migration is already applied', async () => {
		expect(await migrateCommand()).toMatchObject({ code: 0, output: 'Migrations applied\n' });
	});

	it('exits non-zero on a broken migration and applies none of it', async () => {
		const folder = await withExtraMigration(
			'CREATE TABLE half_done (id integer);--> statement-breakpoint\nSELECT 1 / 0;'
		);
		const run = await migrateCommand(folder);
		expect(run.code).toBe(1);
		expect(run.output).toContain('division by zero');
		expect(await tableExists('half_done')).toBe(false);
	});

	it('refuses to start when DATABASE_URL does not name the app role', async () => {
		const run = await promisify(execFile)(process.execPath, ['src/lib/server/db/cli/migrate.ts'], {
			env: {
				...process.env,
				MIGRATE_DATABASE_URL: database.ownerUrl(),
				DATABASE_URL: database.ownerUrl()
			}
		}).catch((failed: { code: number; stderr: string }) => failed);
		expect(run).toMatchObject({ code: 1 });
		expect((run as { stderr: string }).stderr).toContain('must sign in as as_dashboard_app');
	});
});

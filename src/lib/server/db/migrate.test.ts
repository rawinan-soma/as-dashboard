import { execFile } from 'node:child_process';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MIGRATIONS } from './migrate';
import { asOwner, localUrls, withDatabase } from './local';
import { useTestDatabase } from './test-database';

const database = useTestDatabase();

/**
 * Runs the real `pnpm db:migrate` command, by default against this test's (already migrated)
 * database. It gets no `DATABASE_URL`: the runner signs in as the owner only and never needs the
 * app's password.
 */
async function migrateCommand(migrationsFolder = MIGRATIONS, ownerUrl = database.ownerUrl()) {
	try {
		const { stdout } = await promisify(execFile)(
			process.execPath,
			['src/lib/server/db/cli/migrate.ts'],
			{
				env: {
					...process.env,
					MIGRATE_DATABASE_URL: ownerUrl,
					DATABASE_URL: '',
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

interface JournalEntry {
	idx: number;
	when: number;
	tag: string;
}

/** A copy of the committed migrations whose journal lists what `edit` returns. */
async function migrationsWith(edit: (entries: JournalEntry[]) => JournalEntry[]): Promise<string> {
	scratch = await mkdtemp(join(tmpdir(), 'as-dashboard-migrations-'));
	await cp(MIGRATIONS, scratch, { recursive: true });
	const journalPath = join(scratch, 'meta', '_journal.json');
	const journal = JSON.parse(await readFile(journalPath, 'utf8'));
	journal.entries = edit(journal.entries);
	await writeFile(journalPath, JSON.stringify(journal));
	return scratch;
}

/** The committed migrations plus one more, written by the test. */
async function withExtraMigration(statements: string): Promise<string> {
	const folder = await migrationsWith((entries) => {
		const last = entries.at(-1)!;
		return [...entries, { ...last, idx: last.idx + 1, when: last.when + 1, tag: '9999_test' }];
	});
	await writeFile(join(folder, '9999_test.sql'), statements);
	return folder;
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
});

describe('adding ผลิตผลทางการเกษตร to a database in one run (#65)', () => {
	/** The last migration of the pilot release; every later sample type is pending on it. */
	const RELEASED = '0005_sessions_grants';
	const name = `as_dashboard_test_${process.pid}_unmigrated`;
	const url = withDatabase(localUrls().owner, name);

	beforeEach(async () => {
		await asOwner((sql) => sql.unsafe(`CREATE DATABASE ${name}`));
	});
	afterEach(async () => {
		await asOwner((sql) => sql.unsafe(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`));
	});

	const storeProduce = () =>
		asOwner(async (sql) => {
			await sql`INSERT INTO sampling_sites VALUES ('agricultural_produce', 'R-1', 'ตลาดทดสอบ', 15, 101)`;
			const inserted = await sql`INSERT INTO environmental_samples
				(medium, site_code, sample_date, result, below_detection, arsenic_form, produce_group, produce_name)
				VALUES ('agricultural_produce', 'R-1', '2026-04-06', 0.25, false, 'total', 'other_crop', 'ผักบุ้ง')`;
			return inserted.count;
		}, name);

	it('migrates an empty database', async () => {
		expect(await migrateCommand(MIGRATIONS, url)).toMatchObject({ code: 0 });
		expect(await storeProduce()).toBe(1);
	});

	it('migrates a database of the released version and changes no row it holds', async () => {
		const released = await migrationsWith((entries) =>
			entries.slice(0, entries.findIndex((entry) => entry.tag === RELEASED) + 1)
		);
		expect(await migrateCommand(released, url)).toMatchObject({ code: 0 });
		await asOwner(
			(sql) =>
				sql`
				INSERT INTO villages VALUES ('88000001', 'บ้านทดสอบ', 1, 'ต', 'อ', 'จ', 14.1, 100.1);
				INSERT INTO village_screenings VALUES ('88000001', '2026-03-15', 120, 3);
				INSERT INTO sampling_sites VALUES
					('water', 'X-1', 'บ่อทดสอบ', 14.3, 100.3),
					('aquatic_animal', 'X-1', 'บ่อเลี้ยงทดสอบ', 14.5, 100.5),
					('sediment', 'X-1', 'ท้องห้วยทดสอบ', 14.6, 100.6);
				INSERT INTO environmental_samples
					(medium, site_code, sample_date, result, below_detection, species, tissue, arsenic_form) VALUES
					('water', 'X-1', '2026-04-01', 0.012, false, NULL, NULL, NULL),
					('water', 'X-1', '2026-04-02', NULL, true, NULL, NULL, NULL),
					('aquatic_animal', 'X-1', '2026-04-02', 2.4, false, 'หอยขม', 'ทั้งตัว', 'total'),
					('sediment', 'X-1', '2026-04-03', 12.5, false, NULL, NULL, NULL);
				INSERT INTO imports (file_name, content, data_kinds, imported_by_email)
					VALUES ('old.xlsx', 'old', '{village,water,aquatic_animal,sediment}', 'admin@test.local');
				INSERT INTO audit_log (actor_email, action, import_id) VALUES ('admin@test.local', 'import', 1);
				INSERT INTO authorized_users (email, role) VALUES ('admin@test.local', 'admin');`.simple(),
			name
		);
		const rows = () =>
			asOwner(
				async (sql) => ({
					villages: [...(await sql`SELECT * FROM villages`)],
					screenings: [...(await sql`SELECT * FROM village_screenings`)],
					sites: [...(await sql`SELECT * FROM sampling_sites ORDER BY medium, site_code`)],
					samples: [...(await sql`SELECT * FROM environmental_samples ORDER BY id`)],
					imports: [...(await sql`SELECT * FROM imports`)],
					audit: [...(await sql`SELECT * FROM audit_log`)],
					users: [...(await sql`SELECT * FROM authorized_users`)]
				}),
				name
			);
		const before = await rows();
		expect(before.samples).toHaveLength(4);

		expect(await migrateCommand(MIGRATIONS, url)).toMatchObject({ code: 0 });
		expect(await rows()).toEqual({
			...before,
			samples: before.samples.map((row) => ({ ...row, produce_group: null, produce_name: null }))
		});
		expect(await storeProduce()).toBe(1);
	});
});

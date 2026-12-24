/**
 * The tables, enums and constraints of Backend Schema §4 to §6 that the imports, the audit log,
 * the authorized users, their sessions and their password setup links need. drizzle-kit generates the SQL
 * migrations from this file. Grants and the `audit_log` triggers are hand-written in their own
 * migration (Backend Schema §8).
 *
 * Imported by the migration and seed commands, which Node runs without SvelteKit's aliases, so
 * this file and what it imports use relative paths only.
 */
import { sql } from 'drizzle-orm';
import {
	bigint,
	boolean,
	check,
	customType,
	date,
	foreignKey,
	index,
	integer,
	numeric,
	pgEnum,
	pgTable,
	primaryKey,
	text,
	timestamp,
	uniqueIndex
} from 'drizzle-orm/pg-core';

/** postgres.js reads `bytea` as a Node Buffer; the app speaks plain bytes. */
const bytea = customType<{ data: Uint8Array; driverData: Uint8Array }>({
	dataType: () => 'bytea',
	fromDriver: (value) => new Uint8Array(value.buffer, value.byteOffset, value.byteLength)
});

/** Every instant is written by the app from its own clock; the `now()` default is never relied on. */
const instant = (name: string) =>
	timestamp(name, { withTimezone: true, mode: 'date' }).notNull().defaultNow();

const id = () => bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity();

/** Coordinates and results keep the file's value exactly (Backend Schema §2). */
const exact = (name: string) => numeric(name, { mode: 'number' });

export const sampleMedium = pgEnum('sample_medium', [
	'water',
	'water_supply',
	'drinking_water',
	'aquatic_animal',
	'sediment',
	'agricultural_produce'
]);
export const dataKind = pgEnum('data_kind', [
	'village',
	'water',
	'water_supply',
	'drinking_water',
	'aquatic_animal',
	'sediment',
	'agricultural_produce'
]);
export const arsenicForm = pgEnum('arsenic_form', ['total', 'inorganic']);
export const aquaticTissue = pgEnum('aquatic_tissue', ['เนื้อ', 'ทั้งตัว', 'อื่นๆ']);
export const produceGroup = pgEnum('produce_group', ['polished_rice', 'husked_rice', 'other_crop']);
export const userRole = pgEnum('user_role', ['viewer', 'admin']);
export const auditAction = pgEnum('audit_action', [
	'import',
	'add_user',
	'remove_user',
	'issue_link',
	'change_role'
]);

export const villages = pgTable(
	'villages',
	{
		villageCode: text('village_code').primaryKey(),
		villageName: text('village_name').notNull(),
		moo: integer('moo'),
		subdistrict: text('subdistrict').notNull(),
		district: text('district').notNull(),
		province: text('province').notNull(),
		lat: exact('lat').notNull(),
		lon: exact('lon').notNull()
	},
	(t) => [check('villages_village_code_check', sql`${t.villageCode} ~ '^[0-9]{8}$'`)]
);

export const villageScreenings = pgTable(
	'village_screenings',
	{
		villageCode: text('village_code')
			.notNull()
			.references(() => villages.villageCode, { onDelete: 'cascade' }),
		screeningDate: date('screening_date', { mode: 'string' }).notNull(),
		testedCount: integer('tested_count').notNull(),
		highCount: integer('high_count').notNull()
	},
	(t) => [
		primaryKey({ columns: [t.villageCode, t.screeningDate] }),
		check('village_screenings_tested_count_check', sql`${t.testedCount} >= 0`),
		check('village_screenings_high_count_check', sql`${t.highCount} >= 0`),
		check('village_screenings_high_within_tested_check', sql`${t.highCount} <= ${t.testedCount}`)
	]
);

export const samplingSites = pgTable(
	'sampling_sites',
	{
		medium: sampleMedium('medium').notNull(),
		siteCode: text('site_code').notNull(),
		siteName: text('site_name').notNull(),
		lat: exact('lat').notNull(),
		lon: exact('lon').notNull()
	},
	(t) => [primaryKey({ columns: [t.medium, t.siteCode] })]
);

export const environmentalSamples = pgTable(
	'environmental_samples',
	{
		id: id(),
		medium: sampleMedium('medium').notNull(),
		siteCode: text('site_code').notNull(),
		sampleDate: date('sample_date', { mode: 'string' }).notNull(),
		result: exact('result'),
		belowDetection: boolean('below_detection').notNull(),
		species: text('species'),
		tissue: aquaticTissue('tissue'),
		arsenicForm: arsenicForm('arsenic_form'),
		produceGroup: produceGroup('produce_group'),
		produceName: text('produce_name')
	},
	(t) => [
		foreignKey({
			name: 'environmental_samples_site_fk',
			columns: [t.medium, t.siteCode],
			foreignColumns: [samplingSites.medium, samplingSites.siteCode]
		}).onDelete('cascade'),
		index('environmental_samples_site_date_idx').on(t.medium, t.siteCode, t.sampleDate),
		check(
			'environmental_samples_result_or_below_detection_check',
			sql`${t.belowDetection} = (${t.result} IS NULL)`
		),
		check('environmental_samples_result_check', sql`${t.result} >= 0`),
		check(
			'environmental_samples_aquatic_columns_check',
			sql`(${t.medium} = 'aquatic_animal') = (${t.species} IS NOT NULL AND ${t.tissue} IS NOT NULL AND ${t.arsenicForm} IS NOT NULL)`
		),
		// The migrator runs all pending migrations in one transaction, where PostgreSQL refuses an
		// enum value that the same transaction added. So this compares the text, not the value.
		check(
			'environmental_samples_produce_columns_check',
			sql`CASE WHEN ${t.medium}::text = 'agricultural_produce' THEN ${t.produceGroup} IS NOT NULL AND ${t.produceName} IS NOT NULL AND ${t.arsenicForm} IS NOT NULL AND ${t.species} IS NULL AND ${t.tissue} IS NULL ELSE ${t.produceGroup} IS NULL AND ${t.produceName} IS NULL END`
		),
		check(
			'environmental_samples_other_crop_total_check',
			sql`${t.produceGroup} IS DISTINCT FROM 'other_crop' OR ${t.arsenicForm} IS NOT DISTINCT FROM 'total'`
		)
	]
);

export const imports = pgTable(
	'imports',
	{
		id: id(),
		fileName: text('file_name').notNull(),
		content: bytea('content').notNull(),
		dataKinds: dataKind('data_kinds').array().notNull(),
		importedByEmail: text('imported_by_email').notNull(),
		importedAt: instant('imported_at')
	},
	(t) => [check('imports_data_kinds_check', sql`cardinality(${t.dataKinds}) >= 1`)]
);

export const auditLog = pgTable(
	'audit_log',
	{
		id: id(),
		createdAt: instant('created_at'),
		actorEmail: text('actor_email').notNull(),
		action: auditAction('action').notNull(),
		targetEmail: text('target_email'),
		role: userRole('role'),
		importId: bigint('import_id', { mode: 'number' }).references(() => imports.id, {
			onDelete: 'restrict'
		})
	},
	(t) => [
		check('audit_log_import_id_check', sql`(${t.importId} IS NOT NULL) = (${t.action} = 'import')`),
		check(
			'audit_log_target_email_check',
			sql`(${t.targetEmail} IS NOT NULL) = (${t.action} IN ('add_user', 'remove_user', 'issue_link', 'change_role'))`
		),
		check(
			'audit_log_role_check',
			sql`(${t.role} IS NOT NULL) = (${t.action} IN ('add_user', 'change_role'))`
		)
	]
);

export const authorizedUsers = pgTable(
	'authorized_users',
	{
		id: id(),
		email: text('email').notNull(),
		realName: text('real_name'),
		agency: text('agency'),
		role: userRole('role').notNull(),
		/** argon2 hash (NFR-01); null until the user sets a password through a link (FR-02). */
		passwordHash: text('password_hash')
	},
	(t) => [
		uniqueIndex('authorized_users_email_key').on(t.email),
		check('authorized_users_email_lower_check', sql`${t.email} = lower(${t.email})`),
		check('authorized_users_email_at_check', sql`${t.email} LIKE '%@%'`)
	]
);

/** At most one per user. The token itself is never stored, only its SHA-256 hash in hex (NFR-01). */
export const passwordSetupLinks = pgTable(
	'password_setup_links',
	{
		tokenHash: text('token_hash').primaryKey(),
		userId: bigint('user_id', { mode: 'number' })
			.notNull()
			.references(() => authorizedUsers.id, { onDelete: 'cascade' }),
		expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'date' }).notNull()
	},
	(t) => [uniqueIndex('password_setup_links_user_id_key').on(t.userId)]
);

/** One per signed-in session. The token is in the cookie; only its SHA-256 hash in hex is stored (NFR-01). */
export const sessions = pgTable(
	'sessions',
	{
		tokenHash: text('token_hash').primaryKey(),
		userId: bigint('user_id', { mode: 'number' })
			.notNull()
			.references(() => authorizedUsers.id, { onDelete: 'cascade' }),
		createdAt: instant('created_at'),
		lastSeenAt: instant('last_seen_at')
	},
	(t) => [index('sessions_user_id_idx').on(t.userId)]
);

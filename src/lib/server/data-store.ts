/**
 * The dashboard's data in PostgreSQL. An import replaces its kinds, stores the original file and
 * writes its audit entry in one transaction, so a failure anywhere leaves all three as they were
 * (FR-10, FR-12, OQ-26). Readers use one snapshot, so they never see half an import.
 */
import { desc, eq, sql } from 'drizzle-orm';
import { DATA_KINDS, type DataKind } from '$lib/domain/model';
import type { CurrentKind, ImportRecord } from '$lib/import/contract';
import { appendAudit } from './audit-log';
import { db } from './db/client';
import { countKind, readKind, replaceKind } from './db/sample-data';
import { imports } from './db/schema';
import type { Dataset, KindData } from './rows';

export interface StoredImport extends ImportRecord {
	content: Uint8Array;
}

/** Any fixed key: every import takes it, so imports run one after another (Backend Schema §5). */
const IMPORT_LOCK = 25;

const snapshot = { isolationLevel: 'repeatable read', accessMode: 'read only' } as const;

const record = {
	id: imports.id,
	fileName: imports.fileName,
	kinds: imports.dataKinds,
	importedBy: imports.importedByEmail,
	importedAt: imports.importedAt
};

const toRecord = (row: { importedAt: Date } & Omit<ImportRecord, 'importedAt'>): ImportRecord => ({
	...row,
	importedAt: row.importedAt.toISOString()
});

export async function currentData(): Promise<Dataset> {
	return db().transaction(async (tx) => {
		const entries: [DataKind, KindData<DataKind>][] = [];
		for (const kind of DATA_KINDS) entries.push([kind, await readKind(tx, kind)]);
		return Object.fromEntries(entries) as Dataset;
	}, snapshot);
}

export async function currentKinds(): Promise<CurrentKind[]> {
	return db().transaction(async (tx) => {
		const kinds: CurrentKind[] = [];
		for (const kind of DATA_KINDS) {
			const [latest] = await tx
				.select({ importedAt: imports.importedAt })
				.from(imports)
				.where(sql`${kind}::data_kind = ANY(${imports.dataKinds})`)
				.orderBy(desc(imports.id))
				.limit(1);
			kinds.push({
				kind,
				count: await countKind(tx, kind),
				importedAt: latest?.importedAt.toISOString() ?? null
			});
		}
		return kinds;
	}, snapshot);
}

/** Newest first, without file content. */
export async function importHistory(): Promise<ImportRecord[]> {
	const rows = await db().select(record).from(imports).orderBy(desc(imports.id));
	return rows.map(toRecord);
}

export async function storedImport(id: number): Promise<StoredImport | undefined> {
	if (!Number.isSafeInteger(id)) return undefined;
	const [row] = await db()
		.select({ ...record, content: imports.content })
		.from(imports)
		.where(eq(imports.id, id));
	return row && { ...toRecord(row), content: row.content };
}

export interface Replacement {
	fileName: string;
	content: Uint8Array;
	data: Partial<Dataset>;
	importedBy: string;
	/** The app's clock, for the import and its audit entry. */
	now: Date;
}

/** Replaces every kind in `data`, stores the original file and audits it, all or nothing. */
export async function replaceKinds({
	fileName,
	content,
	data,
	importedBy,
	now
}: Replacement): Promise<ImportRecord> {
	const kinds = DATA_KINDS.filter((kind) => data[kind] !== undefined);
	if (kinds.length === 0) throw new Error('An import must replace at least one kind');
	return db().transaction(async (tx) => {
		await tx.execute(sql`SELECT pg_advisory_xact_lock(${IMPORT_LOCK})`);
		for (const kind of kinds) await replaceKind(tx, kind, data[kind]!);
		const [stored] = await tx
			.insert(imports)
			.values({ fileName, content, dataKinds: kinds, importedByEmail: importedBy, importedAt: now })
			.returning(record);
		await appendAudit(tx, importedBy, now, { action: 'import', importId: stored.id });
		return toRecord(stored);
	});
}

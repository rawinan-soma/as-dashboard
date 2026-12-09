/**
 * The dashboard's data in PostgreSQL. An import replaces its kinds, stores the original file and
 * writes its audit entry in one transaction, so a failure anywhere leaves all three as they were
 * (FR-10, FR-12, OQ-26). Readers use one snapshot, so they never see half an import.
 */
import { desc, eq, sql } from 'drizzle-orm';
import { DATA_KINDS, type DataKind } from '$lib/domain/model';
import type { CurrentKind, ImportRecord } from '$lib/import/contract';
import { appendAudit, type Context } from './audit-log';
import { db, READ_SNAPSHOT } from './db/client';
import { lockForTransaction } from './db/locks';
import { countKind, readKind, replaceKind } from './db/sample-data';
import { imports } from './db/schema';
import type { Dataset, KindData } from './rows';

export interface StoredImport extends ImportRecord {
	content: Uint8Array;
}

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
	}, READ_SNAPSHOT);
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
	}, READ_SNAPSHOT);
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

/** One checked file and the rows it replaces. */
export interface Replacement {
	fileName: string;
	content: Uint8Array;
	data: Partial<Dataset>;
}

/**
 * Replaces every kind in `data`, stores the original file and audits it, all or nothing. The
 * context's actor and clock go on both the import and its audit entry.
 */
export async function replaceKinds(
	context: Context,
	{ fileName, content, data }: Replacement
): Promise<ImportRecord> {
	const kinds = DATA_KINDS.filter((kind) => data[kind] !== undefined);
	if (kinds.length === 0) throw new Error('An import must replace at least one kind');
	return db().transaction(async (tx) => {
		await lockForTransaction(tx, 'import');
		for (const kind of kinds) await replaceKind(tx, kind, data[kind]!);
		const [stored] = await tx
			.insert(imports)
			.values({
				fileName,
				content,
				dataKinds: kinds,
				importedByEmail: context.actor,
				importedAt: context.now
			})
			.returning(record);
		await appendAudit(tx, context, { action: 'import', importId: stored.id });
		return toRecord(stored);
	});
}

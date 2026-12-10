/**
 * The audit writer (FR-24). It only inserts: no code path updates or deletes an entry, and the
 * database refuses both to the app's role (NFR-10, OQ-43). The caller passes its own transaction,
 * so the entry and the action commit or roll back together (OQ-26).
 */
import { count, desc, eq } from 'drizzle-orm';
import {
	AUDIT_PAGE_SIZE,
	type AuditEntry,
	type AuditEvent,
	type AuditPageData
} from '$lib/audit/contract';
import { db, READ_SNAPSHOT, type Executor } from './db/client';
import { auditLog, imports } from './db/schema';

/**
 * What the writer stores. An import entry points to its `imports` row, which names the file and
 * the kinds; a reader joins them back into an `AuditEvent`.
 */
export type AuditWrite =
	Exclude<AuditEvent, { action: 'import' }> | { action: 'import'; importId: number };

/** Who acts and when. The actor is the signed-in admin's email; `now` is the app's clock. */
export interface Context {
	actor: string;
	now: Date;
}

/** The time is the app's `now`, never the database's (the column default is not used). */
export async function appendAudit(
	ex: Executor,
	{ actor, now }: Context,
	event: AuditWrite
): Promise<number> {
	const [{ id }] = await ex
		.insert(auditLog)
		.values({
			createdAt: now,
			actorEmail: actor,
			action: event.action,
			targetEmail: 'targetEmail' in event ? event.targetEmail : null,
			role: 'role' in event ? event.role : null,
			importId: event.action === 'import' ? event.importId : null
		})
		.returning({ id: auditLog.id });
	return id;
}

type Row = typeof auditLog.$inferSelect & {
	fileName: string | null;
	kinds: (typeof imports.$inferSelect)['dataKinds'] | null;
};

function toEntry(row: Row): AuditEntry {
	const base = { id: row.id, actor: row.actorEmail, at: row.createdAt.toISOString() };
	const required = <T>(value: T | null): T => {
		if (value === null) throw new Error(`audit entry ${row.id} is missing a column`);
		return value;
	};
	switch (row.action) {
		case 'import':
			return {
				...base,
				action: 'import',
				fileName: required(row.fileName),
				kinds: required(row.kinds)
			};
		case 'add_user':
		case 'change_role':
			return {
				...base,
				action: row.action,
				targetEmail: required(row.targetEmail),
				role: required(row.role)
			};
		case 'remove_user':
		case 'issue_link':
			return { ...base, action: row.action, targetEmail: required(row.targetEmail) };
	}
}

/** Newest first. Null for a page that is not a whole number from 1 to `pageCount`. */
export async function auditPage(page: number): Promise<AuditPageData | null> {
	return db().transaction(async (tx) => {
		const [{ total }] = await tx.select({ total: count() }).from(auditLog);
		const pageCount = Math.max(1, Math.ceil(total / AUDIT_PAGE_SIZE));
		if (!Number.isSafeInteger(page) || page < 1 || page > pageCount) return null;
		const rows = await tx
			.select({
				id: auditLog.id,
				createdAt: auditLog.createdAt,
				actorEmail: auditLog.actorEmail,
				action: auditLog.action,
				targetEmail: auditLog.targetEmail,
				role: auditLog.role,
				importId: auditLog.importId,
				fileName: imports.fileName,
				kinds: imports.dataKinds
			})
			.from(auditLog)
			.leftJoin(imports, eq(auditLog.importId, imports.id))
			.orderBy(desc(auditLog.id))
			.limit(AUDIT_PAGE_SIZE)
			.offset((page - 1) * AUDIT_PAGE_SIZE);
		return { entries: rows.map(toEntry), page, pageCount, total };
	}, READ_SNAPSHOT);
}

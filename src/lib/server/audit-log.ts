/**
 * The audit log (FR-24) until the database exists. Append-only: nothing updates or deletes an
 * entry (NFR-10). Callers append inside their own swap, before their new state is visible, so an
 * append that throws leaves the action undone (OQ-26).
 */
import {
	AUDIT_PAGE_SIZE,
	type AuditEntry,
	type AuditEvent,
	type AuditPageData
} from '$lib/audit/contract';

/** Oldest first; an entry's id is its position plus one. */
let entries: readonly AuditEntry[] = [];

export async function appendAudit(
	actor: string,
	now: Date,
	event: AuditEvent
): Promise<AuditEntry> {
	const entry: AuditEntry = { ...event, id: entries.length + 1, actor, at: now.toISOString() };
	entries = [...entries, entry];
	return entry;
}

/** Newest first. Null for a page that is not a whole number from 1 to `pageCount`. */
export async function auditPage(page: number): Promise<AuditPageData | null> {
	const total = entries.length;
	const pageCount = Math.max(1, Math.ceil(total / AUDIT_PAGE_SIZE));
	if (!Number.isSafeInteger(page) || page < 1 || page > pageCount) return null;
	const end = total - (page - 1) * AUDIT_PAGE_SIZE;
	const start = Math.max(0, end - AUDIT_PAGE_SIZE);
	return { entries: entries.slice(start, end).reverse(), page, pageCount, total };
}

/** Test-only: back to an empty log. */
export function resetAuditLog(): void {
	entries = [];
}

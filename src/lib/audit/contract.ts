import type { DataKind, UserRole } from '$lib/domain/model';

/**
 * What an admin did (FR-24). One variant per `audit_action`, carrying exactly the columns the
 * Backend Schema's CHECK constraints require for it, so an entry with a missing target or a stray
 * role cannot be built.
 */
export type AuditEvent =
	| { action: 'import'; fileName: string; kinds: DataKind[] }
	| { action: 'add_user'; targetEmail: string; role: UserRole }
	| { action: 'remove_user'; targetEmail: string }
	| { action: 'issue_link'; targetEmail: string }
	| { action: 'change_role'; targetEmail: string; role: UserRole };

export type AuditAction = AuditEvent['action'];

/** One row of the audit log. `actor` and `targetEmail` are copied at the time (OQ-39). */
export type AuditEntry = AuditEvent & {
	id: number;
	actor: string;
	/** ISO instant. */
	at: string;
};

export const AUDIT_PAGE_SIZE = 50;

/** SC-07: newest first, 50 to a page, no filter (OQ-51). */
export interface AuditPageData {
	entries: AuditEntry[];
	/** 1-based. */
	page: number;
	/** At least 1, even when the log is empty. */
	pageCount: number;
	total: number;
}

export const AUDIT_ACTION_LABEL: Record<AuditAction, string> = {
	import: 'นำเข้า',
	add_user: 'เพิ่มผู้ใช้',
	remove_user: 'ลบผู้ใช้',
	issue_link: 'ออกลิงก์ตั้งรหัสผ่าน',
	change_role: 'เปลี่ยนบทบาท'
};

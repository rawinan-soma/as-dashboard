import { formatThaiDateTime } from '$lib/domain/dates';
import type { UserRow } from './contract';

export interface AccessLabel {
	text: string;
	/** A second, quieter line: a newer link waiting while the old password still works (FR-06). */
	note: string | null;
}

/** What the "สถานะการเข้าใช้" cell says, from the derived states of the Backend Schema. */
export function accessLabel(
	row: Pick<UserRow, 'hasPassword' | 'linkExpiresAt'>,
	now: Date
): AccessLabel {
	const until = row.linkExpiresAt === null ? null : new Date(row.linkExpiresAt);
	const usable = until !== null && until > now;
	if (row.hasPassword) {
		return {
			text: 'ตั้งรหัสผ่านแล้ว',
			note: usable ? `มีลิงก์ใหม่ใช้ได้ถึง ${formatThaiDateTime(until)}` : null
		};
	}
	if (usable) {
		return { text: `รอตั้งรหัสผ่าน · ลิงก์ใช้ได้ถึง ${formatThaiDateTime(until)}`, note: null };
	}
	return {
		text: until === null ? 'รอตั้งรหัสผ่าน · ไม่มีลิงก์' : 'รอตั้งรหัสผ่าน · ลิงก์หมดอายุแล้ว',
		note: null
	};
}

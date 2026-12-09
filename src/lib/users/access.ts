import { formatThaiDateTime } from '$lib/domain/dates';
import type { UserRow } from './contract';

/**
 * What the "สถานะการเข้าใช้" cell says, from the derived states of the Backend Schema. The two
 * parts read as one phrase, "รอตั้งรหัสผ่าน · ลิงก์หมดอายุแล้ว", and the page sets them on two lines.
 */
export interface AccessLabel {
	password: 'ตั้งรหัสผ่านแล้ว' | 'รอตั้งรหัสผ่าน';
	/** Null only once a password is set and no newer link is usable. */
	link: string | null;
}

export function accessLabel(
	row: Pick<UserRow, 'hasPassword' | 'linkExpiresAt'>,
	now: Date
): AccessLabel {
	const until = row.linkExpiresAt === null ? null : new Date(row.linkExpiresAt);
	const usable = until !== null && until > now;
	if (row.hasPassword) {
		return {
			password: 'ตั้งรหัสผ่านแล้ว',
			link: usable ? `มีลิงก์ใหม่ใช้ได้ถึง ${formatThaiDateTime(until)}` : null
		};
	}
	return {
		password: 'รอตั้งรหัสผ่าน',
		link: usable
			? `ลิงก์ใช้ได้ถึง ${formatThaiDateTime(until)}`
			: until === null
				? 'ไม่มีลิงก์'
				: 'ลิงก์หมดอายุแล้ว'
	};
}

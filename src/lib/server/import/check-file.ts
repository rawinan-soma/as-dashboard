import type { IsoDate } from '$lib/domain/dates';
import { checkSheets, type CheckResult } from './check';
import { readWorkbook } from './read';

/** OQ-12. The production server's BODY_SIZE_LIMIT must sit above this, or the upload never arrives. */
export const MAX_FILE_BYTES = 10 * 1024 * 1024;

export async function checkFile(
	fileName: string,
	bytes: Uint8Array,
	today: IsoDate
): Promise<CheckResult> {
	if (!fileName.toLowerCase().endsWith('.xlsx')) {
		return { step: 'rejected', message: 'รับเฉพาะไฟล์ Excel นามสกุล .xlsx' };
	}
	if (bytes.byteLength > MAX_FILE_BYTES) {
		return { step: 'rejected', message: 'ไฟล์ใหญ่เกิน 10 MB' };
	}
	let sheets;
	try {
		sheets = await readWorkbook(bytes);
	} catch {
		return {
			step: 'rejected',
			message: 'เปิดไฟล์นี้ไม่ได้ ไฟล์ต้องเป็น .xlsx ที่บันทึกจาก Excel หรือ Google Sheets'
		};
	}
	return checkSheets(sheets, today);
}

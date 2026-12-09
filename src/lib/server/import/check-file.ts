import { MAX_FILE_BYTES } from '$lib/import/contract';
import type { IsoDate } from '$lib/domain/dates';
import { checkSheets, type CheckResult } from './check';
import { readWorkbook } from './read';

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

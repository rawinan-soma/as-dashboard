import ExcelJS from 'exceljs';
import type { SheetName } from '$lib/import/contract';
import { isSheetName } from './sheets';

/** A cell as the checker sees it: blanks are null, text is trimmed, formulas give their result. */
export type Cell = string | number | boolean | Date | null;

export interface RawRow {
	/** The Excel row number the admin sees. */
	excelRow: number;
	cells: Record<string, Cell>;
}

export interface RawSheet {
	header: string[];
	rows: RawRow[];
}

const TITLE_ROW = 1;
const HEADER_ROW = 2;

function normalize(value: ExcelJS.CellValue): Cell {
	if (value === null || value === undefined) return null;
	if (typeof value === 'string') return value.trim() === '' ? null : value.trim();
	if (typeof value === 'number' || typeof value === 'boolean' || value instanceof Date) {
		return value;
	}
	if ('richText' in value) return normalize(value.richText.map((part) => part.text).join(''));
	if ('formula' in value || 'sharedFormula' in value) {
		return normalize((value as ExcelJS.CellFormulaValue).result as ExcelJS.CellValue);
	}
	if ('hyperlink' in value) return normalize(value.text as ExcelJS.CellValue);
	if ('error' in value) return value.error;
	return null;
}

/**
 * Reads every template sheet in the workbook; other sheets, such as อ่านก่อน, are skipped.
 * Throws when the bytes are not a workbook ExcelJS can open.
 */
export async function readWorkbook(bytes: Uint8Array): Promise<Map<SheetName, RawSheet>> {
	const workbook = new ExcelJS.Workbook();
	await workbook.xlsx.load(bytes as unknown as ArrayBuffer);

	const sheets = new Map<SheetName, RawSheet>();
	workbook.eachSheet((worksheet) => {
		const name = worksheet.name.trim();
		if (!isSheetName(name)) return;

		const headerRow = worksheet.getRow(HEADER_ROW);
		const header: string[] = [];
		headerRow.eachCell((cell, column) => {
			const text = normalize(cell.value);
			header[column - 1] = text === null ? '' : String(text);
		});

		const rows: RawRow[] = [];
		worksheet.eachRow((row, excelRow) => {
			if (excelRow <= Math.max(TITLE_ROW, HEADER_ROW)) return;
			const cells: Record<string, Cell> = {};
			let filled = false;
			header.forEach((name, index) => {
				if (!name) return;
				const value = normalize(row.getCell(index + 1).value);
				cells[name] = value;
				if (value !== null) filled = true;
			});
			if (filled) rows.push({ excelRow, cells });
		});
		sheets.set(name, { header: Array.from(header, (name) => name ?? ''), rows });
	});
	return sheets;
}

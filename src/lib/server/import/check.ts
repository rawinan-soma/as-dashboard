/**
 * Checks every row of an uploaded workbook (FR-11) and, when all pass, turns the sheets into rows
 * for the store. Pure: the caller reads the file and supplies today's date.
 */
import * as v from 'valibot';
import { parseIsoDate, type IsoDate } from '$lib/domain/dates';
import {
	DATA_KINDS,
	PRODUCE_GROUPS,
	PRODUCE_GROUP_LABEL,
	type AquaticTissue,
	type ArsenicForm,
	type DataKind,
	type SampleMedium
} from '$lib/domain/model';
import { MAX_ROWS, SHEET_PAIRS, type IssueGroup, type SheetName } from '$lib/import/contract';
import type { Dataset, EnvironmentalSampleRow, KindData } from '../rows';
import type { Cell, RawSheet } from './read';
import {
	NOT_DETECTED,
	SHEETS,
	SHEET_BY_NAME,
	codeColumn,
	type CellType,
	type ColumnSpec,
	type ParsedCells,
	type SheetSpec
} from './sheets';

/** Thailand's bounding box (OQ-20). */
const LAT = { min: 5.6, max: 20.5 };
const LON = { min: 97.3, max: 105.7 };
/** A year this large is a Buddhist-era year typed by mistake (NFR-11). */
const FIRST_BUDDHIST_ERA_YEAR = 2400;

const PROBLEM = {
	required: 'ช่องนี้ต้องกรอก แต่ว่างอยู่',
	text: 'ต้องเป็นข้อความ',
	villageCode: 'รหัสหมู่บ้านต้องเป็นตัวเลข 8 หลัก',
	decimal: 'ต้องเป็นตัวเลขทศนิยม',
	lat: `ละติจูดต้องอยู่ในประเทศไทย ระหว่าง ${LAT.min} ถึง ${LAT.max}`,
	lon: `ลองจิจูดต้องอยู่ในประเทศไทย ระหว่าง ${LON.min} ถึง ${LON.max}`,
	whole: 'ต้องเป็นจำนวนเต็ม',
	negative: 'ต้องไม่ติดลบ',
	date: 'วันที่ต้องอยู่ในรูปแบบ YYYY-MM-DD ปี ค.ศ. เช่น 2026-03-15',
	buddhistEra: 'ปีต้องเป็น ค.ศ. ไม่ใช่ พ.ศ. เช่น 2026 ไม่ใช่ 2569',
	future: 'วันที่ต้องไม่เลยวันนี้',
	result: `ต้องเป็นตัวเลข หรือคำว่า ${NOT_DETECTED}`,
	choice: (choices: readonly string[]) => `ต้องเป็นค่าใดค่าหนึ่งต่อไปนี้: ${choices.join(', ')}`,
	unknownCode: (sheet: SheetName) => `ไม่มีรหัสนี้ใน sheet ${sheet}`
} as const;

const NUMBER_TEXT = /^[+-]?(\d+(\.\d*)?|\.\d+)$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** A number cell, or text that reads as a plain decimal number; anything else is NaN. */
function toNumber(cell: unknown): number {
	if (typeof cell === 'number') return cell;
	if (typeof cell === 'string' && NUMBER_TEXT.test(cell)) return Number(cell);
	return Number.NaN;
}

/** Excel stores a date as a day count; ExcelJS gives it back as a Date at that day's UTC midnight. */
function toDateText(cell: unknown): unknown {
	return cell instanceof Date ? cell.toISOString().slice(0, 10) : cell;
}

function isCalendarDate(text: string): boolean {
	try {
		parseIsoDate(text);
		return true;
	} catch {
		return false;
	}
}

const asText = v.pipe(
	v.unknown(),
	v.transform((cell) => (typeof cell === 'number' ? String(cell) : cell)),
	v.string(PROBLEM.text)
);

const decimal = (range: { min: number; max: number }, outside: string) =>
	v.pipe(
		v.unknown(),
		v.transform(toNumber),
		v.number(PROBLEM.decimal),
		v.minValue(range.min, outside),
		v.maxValue(range.max, outside)
	);

const count = v.pipe(
	v.unknown(),
	v.transform(toNumber),
	v.number(PROBLEM.whole),
	v.integer(PROBLEM.whole),
	v.minValue(0, PROBLEM.negative)
);

type CellSchema = v.GenericSchema<unknown, unknown>;

function cellSchemas(today: IsoDate): Record<Exclude<CellType, 'choice'>, CellSchema> {
	return {
		text: asText,
		code: asText,
		villageCode: v.pipe(asText, v.regex(/^\d{8}$/, PROBLEM.villageCode)),
		moo: count,
		lat: decimal(LAT, PROBLEM.lat),
		lon: decimal(LON, PROBLEM.lon),
		count,
		date: v.pipe(
			v.unknown(),
			v.transform(toDateText),
			v.string(PROBLEM.date),
			v.regex(ISO_DATE, PROBLEM.date),
			v.check((text) => Number(text.slice(0, 4)) < FIRST_BUDDHIST_ERA_YEAR, PROBLEM.buddhistEra),
			v.check(isCalendarDate, PROBLEM.date),
			v.check((text) => text <= today, PROBLEM.future)
		),
		// Output null stands for ตรวจไม่พบ.
		result: v.union(
			[
				v.pipe(
					v.literal(NOT_DETECTED),
					v.transform(() => null)
				),
				v.pipe(v.unknown(), v.transform(toNumber), v.number(), v.minValue(0, PROBLEM.negative))
			],
			PROBLEM.result
		)
	};
}

function schemaFor(column: ColumnSpec, schemas: ReturnType<typeof cellSchemas>): CellSchema {
	if (column.cell !== 'choice') return schemas[column.cell];
	const choices = column.choices ?? [];
	return v.picklist(choices, PROBLEM.choice(choices));
}

export type CheckResult =
	| { step: 'rejected'; message: string }
	| { step: 'invalid'; groups: IssueGroup[] }
	| { step: 'ready'; data: Partial<Dataset> };

interface ParsedRow {
	excelRow: number;
	cells: ParsedCells;
	/** Columns whose cell failed; rules that read them are skipped for this row. */
	failed: Set<string>;
}

interface Issue {
	sheet: SheetSpec;
	column: string;
	problem: string;
	row: number;
}

/** Refuses the file as a whole before any row is checked, or returns the kinds it holds. */
function presentKinds(
	sheets: Map<SheetName, RawSheet>
): { message: string } | { kinds: DataKind[] } {
	const unpaired: string[] = [];
	const kinds = DATA_KINDS.filter((kind) => {
		const { list, results } = SHEET_PAIRS[kind];
		if (sheets.has(list) !== sheets.has(results)) {
			const [have, lack] = sheets.has(list) ? [list, results] : [results, list];
			unpaired.push(`ไฟล์มี sheet ${have} แต่ไม่มี sheet ${lack}`);
		}
		return sheets.has(list) && sheets.has(results);
	});
	if (unpaired.length > 0) {
		return {
			message: `${unpaired.join(' และ')} ข้อมูลแต่ละชนิดต้องมี sheet ครบคู่ ระบบจึงไม่นำเข้าไฟล์นี้`
		};
	}
	if (kinds.length === 0) {
		return {
			message:
				'ไฟล์นี้ไม่มี sheet ข้อมูลตาม template ต้องมี sheet อย่างน้อยหนึ่งคู่ เช่น village กับ village_screening'
		};
	}

	const missingColumns = kinds.flatMap((kind) =>
		[SHEET_PAIRS[kind].list, SHEET_PAIRS[kind].results].flatMap((name) => {
			const header = new Set(sheets.get(name)?.header);
			const missing = SHEET_BY_NAME.get(name)!
				.columns.filter((column) => column.required && !header.has(column.name))
				.map((column) => column.name);
			return missing.length ? [`sheet ${name} ไม่มีคอลัมน์ ${missing.join(', ')}`] : [];
		})
	);
	if (missingColumns.length > 0) {
		return {
			message: `${missingColumns.join(' และ')} หัวคอลัมน์อยู่ที่แถว 2 และต้องสะกดตาม template`
		};
	}

	const rowCount = kinds.reduce(
		(sum, kind) =>
			sum +
			sheets.get(SHEET_PAIRS[kind].list)!.rows.length +
			sheets.get(SHEET_PAIRS[kind].results)!.rows.length,
		0
	);
	if (rowCount > MAX_ROWS) {
		return {
			message: `ไฟล์มีข้อมูล ${rowCount.toLocaleString('en-US')} แถว เกินที่รับได้ ${MAX_ROWS.toLocaleString('en-US')} แถว`
		};
	}

	// A blank pair would wipe that kind; far likelier a forgotten template sheet than intent.
	const blank = kinds.filter(
		(kind) =>
			sheets.get(SHEET_PAIRS[kind].list)!.rows.length === 0 &&
			sheets.get(SHEET_PAIRS[kind].results)!.rows.length === 0
	);
	if (blank.length > 0) {
		const pairs = blank.map((kind) => `${SHEET_PAIRS[kind].list} กับ ${SHEET_PAIRS[kind].results}`);
		return {
			message: `sheet ${pairs.join(' และ ')} ไม่มีข้อมูล ถ้าไม่ต้องการแทนที่ข้อมูลชนิดนี้ ให้ลบ sheet คู่นั้นออกจากไฟล์`
		};
	}
	return { kinds };
}

function parseSheet(
	spec: SheetSpec,
	raw: RawSheet,
	schemas: ReturnType<typeof cellSchemas>,
	issues: Issue[]
): ParsedRow[] {
	const columns = spec.columns.map((column) => ({ column, schema: schemaFor(column, schemas) }));
	return raw.rows.map(({ excelRow, cells }) => {
		const parsed: ParsedCells = {};
		const failed = new Set<string>();
		for (const { column, schema } of columns) {
			const cell: Cell = cells[column.name] ?? null;
			let problem: string | undefined;
			if (cell === null) {
				if (column.required) problem = PROBLEM.required;
				else parsed[column.name] = null;
			} else {
				const result = v.safeParse(schema, cell, { abortPipeEarly: true });
				if (result.success) parsed[column.name] = result.output;
				else problem = result.issues[0].message;
			}
			if (problem !== undefined) {
				failed.add(column.name);
				issues.push({ sheet: spec, column: column.name, problem, row: excelRow });
			}
		}
		return { excelRow, cells: parsed, failed };
	});
}

function checkRows(spec: SheetSpec, rows: ParsedRow[], issues: Issue[]): void {
	if (spec.unique) {
		const { columns, reportOn, problem } = spec.unique;
		const byKey = new Map<string, number[]>();
		for (const row of rows) {
			if (columns.some((column) => row.failed.has(column))) continue;
			const key = JSON.stringify(columns.map((column) => row.cells[column]));
			byKey.set(key, [...(byKey.get(key) ?? []), row.excelRow]);
		}
		for (const excelRows of byKey.values()) {
			if (excelRows.length < 2) continue;
			for (const row of excelRows) issues.push({ sheet: spec, column: reportOn, problem, row });
		}
	}
	for (const rule of spec.rowChecks ?? []) {
		for (const row of rows) {
			if (rule.reads.some((column) => row.failed.has(column))) continue;
			if (!rule.holds(row.cells)) {
				issues.push({
					sheet: spec,
					column: rule.reportOn,
					problem: rule.problem,
					row: row.excelRow
				});
			}
		}
	}
}

function checkReferences(
	kind: DataKind,
	list: ParsedRow[],
	results: ParsedRow[],
	resultSpec: SheetSpec,
	issues: Issue[]
): void {
	const column = codeColumn(kind);
	const known = new Set(
		list.filter((row) => !row.failed.has(column)).map((row) => row.cells[column])
	);
	const problem = PROBLEM.unknownCode(SHEET_PAIRS[kind].list);
	for (const row of results) {
		if (row.failed.has(column) || known.has(row.cells[column])) continue;
		issues.push({ sheet: resultSpec, column, problem, row: row.excelRow });
	}
}

function group(issues: Issue[]): IssueGroup[] {
	const sheetOrder = (spec: SheetSpec) => SHEETS.indexOf(spec);
	const columnOrder = (issue: Issue) =>
		issue.sheet.columns.findIndex((column) => column.name === issue.column);
	const groups = new Map<string, { issue: Issue; rows: Set<number> }>();
	for (const issue of issues) {
		const key = `${issue.sheet.name}\0${issue.column}\0${issue.problem}`;
		const existing = groups.get(key);
		if (existing) existing.rows.add(issue.row);
		else groups.set(key, { issue, rows: new Set([issue.row]) });
	}
	return [...groups.values()]
		.sort(
			(a, b) =>
				sheetOrder(a.issue.sheet) - sheetOrder(b.issue.sheet) ||
				columnOrder(a.issue) - columnOrder(b.issue) ||
				Math.min(...a.rows) - Math.min(...b.rows)
		)
		.map(({ issue, rows }) => ({
			sheet: issue.sheet.name,
			column: issue.column,
			problem: issue.problem,
			rows: [...rows].sort((x, y) => x - y)
		}));
}

const text = (cells: ParsedCells, column: string) => cells[column] as string;
const num = (cells: ParsedCells, column: string) => cells[column] as number;

function villageData(list: ParsedRow[], results: ParsedRow[]): KindData<'village'> {
	return {
		places: list.map(({ cells }) => ({
			villageCode: text(cells, 'village_code'),
			villageName: text(cells, 'village_name'),
			moo: cells.moo as number | null,
			subdistrict: text(cells, 'subdistrict'),
			district: text(cells, 'district'),
			province: text(cells, 'province'),
			lat: num(cells, 'lat'),
			lon: num(cells, 'lon')
		})),
		results: results.map(({ cells }) => ({
			villageCode: text(cells, 'village_code'),
			screeningDate: text(cells, 'screening_date'),
			testedCount: num(cells, 'tested_count'),
			highCount: num(cells, 'high_count')
		}))
	};
}

type SampleDetails = Pick<
	EnvironmentalSampleRow,
	'species' | 'tissue' | 'arsenicForm' | 'produceGroup' | 'produceName'
>;

const NO_DETAILS: SampleDetails = {
	species: null,
	tissue: null,
	arsenicForm: null,
	produceGroup: null,
	produceName: null
};

/** The columns only some sample types have; null for the rest. */
function sampleDetails(medium: SampleMedium, cells: ParsedCells): SampleDetails {
	switch (medium) {
		case 'aquatic_animal':
			return {
				...NO_DETAILS,
				species: text(cells, 'species'),
				tissue: cells.tissue as AquaticTissue,
				arsenicForm: cells.arsenic_form as ArsenicForm
			};
		case 'agricultural_produce':
			return {
				...NO_DETAILS,
				arsenicForm: cells.arsenic_form as ArsenicForm,
				produceGroup: PRODUCE_GROUPS.find(
					(group) => PRODUCE_GROUP_LABEL[group] === cells.produce_group
				)!,
				produceName: text(cells, 'produce_name')
			};
		default:
			return NO_DETAILS;
	}
}

function siteData(
	medium: SampleMedium,
	list: ParsedRow[],
	results: ParsedRow[]
): KindData<SampleMedium> {
	return {
		places: list.map(({ cells }) => ({
			medium,
			siteCode: text(cells, 'site_code'),
			siteName: text(cells, 'site_name'),
			lat: num(cells, 'lat'),
			lon: num(cells, 'lon')
		})),
		results: results.map(({ cells }) => ({
			medium,
			siteCode: text(cells, 'site_code'),
			sampleDate: text(cells, 'sample_date'),
			result: cells.result as number | null,
			belowDetection: cells.result === null,
			...sampleDetails(medium, cells)
		}))
	};
}

export function checkSheets(sheets: Map<SheetName, RawSheet>, today: IsoDate): CheckResult {
	const present = presentKinds(sheets);
	if ('message' in present) return { step: 'rejected', message: present.message };

	const schemas = cellSchemas(today);
	const issues: Issue[] = [];
	const parsed = present.kinds.map((kind) => {
		const [listSpec, resultSpec] = [SHEET_PAIRS[kind].list, SHEET_PAIRS[kind].results].map((name) =>
			SHEET_BY_NAME.get(name)!
		);
		const list = parseSheet(listSpec, sheets.get(listSpec.name)!, schemas, issues);
		const results = parseSheet(resultSpec, sheets.get(resultSpec.name)!, schemas, issues);
		checkRows(listSpec, list, issues);
		checkRows(resultSpec, results, issues);
		checkReferences(kind, list, results, resultSpec, issues);
		return { kind, list, results };
	});

	if (issues.length > 0) return { step: 'invalid', groups: group(issues) };

	const data: Partial<Dataset> = {};
	for (const { kind, list, results } of parsed) {
		if (kind === 'village') data.village = villageData(list, results);
		else data[kind] = siteData(kind, list, results);
	}
	return { step: 'ready', data };
}

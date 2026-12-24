/**
 * The import template, one entry per sheet (Ref-5, #12, OQ-40). The checker and the blank template
 * both read this table, so a column exists in one exactly when it exists in the other.
 */
import { DATA_KINDS, PRODUCE_GROUPS, PRODUCE_GROUP_LABEL, type DataKind } from '$lib/domain/model';
import { SHEET_PAIRS, type SheetName } from '$lib/import/contract';

export const NOT_DETECTED = 'ตรวจไม่พบ';
export const TISSUES = ['เนื้อ', 'ทั้งตัว', 'อื่นๆ'] as const;
export const ARSENIC_FORMS = ['total', 'inorganic'] as const;
const PRODUCE_GROUP_CHOICES = PRODUCE_GROUPS.map((group) => PRODUCE_GROUP_LABEL[group]);

/** How the checker reads a cell. `code` and `date` columns are text-formatted in the template. */
export type CellType =
	'text' | 'code' | 'villageCode' | 'moo' | 'lat' | 'lon' | 'count' | 'date' | 'result' | 'choice';

export interface ColumnSpec {
	name: string;
	required: boolean;
	cell: CellType;
	/** The format and description shown in the template's column dictionary. */
	format: string;
	description: string;
	choices?: readonly string[];
}

/** Cells after parsing, keyed by template header name. */
export type ParsedCells = Record<string, unknown>;

export interface SheetSpec {
	name: SheetName;
	kind: DataKind;
	role: 'list' | 'results';
	title: string;
	columns: readonly ColumnSpec[];
	/** No two rows may share these columns; the problem is reported on `reportOn`. */
	unique?: { columns: readonly string[]; reportOn: string; problem: string };
	/** Rules across cells of one row, checked once every cell they read has parsed. */
	rowChecks?: readonly {
		reads: readonly string[];
		reportOn: string;
		problem: string;
		holds: (cells: ParsedCells) => boolean;
	}[];
}

const DUPLICATE_CODE = 'รหัสนี้ซ้ำกับแถวอื่นใน sheet เดียวกัน';
const uniqueCode = (column: string) => ({
	columns: [column],
	reportOn: column,
	problem: DUPLICATE_CODE
});

const col = (
	name: string,
	required: boolean,
	cell: CellType,
	format: string,
	description: string,
	choices?: readonly string[]
): ColumnSpec => ({ name, required, cell, format, description, ...(choices ? { choices } : {}) });

/** What one row of a list sheet is. */
type SiteNoun = 'จุดเก็บ' | 'ระบบ';

const siteList = (noun: SiteNoun, codeAdvice: string) => [
	col('site_code', true, 'code', 'ข้อความ', `รหัส${noun} ห้ามซ้ำใน sheet นี้ ${codeAdvice}`),
	col('site_name', true, 'text', 'ข้อความ', `ชื่อ${noun}`),
	col('lat', true, 'lat', 'ทศนิยม WGS84', 'ละติจูด เช่น 14.123456'),
	col('lon', true, 'lon', 'ทศนิยม WGS84', 'ลองจิจูด เช่น 100.123456')
];

const SITE_LIST = siteList('จุดเก็บ', 'จุดที่ย้ายตำแหน่งให้ตั้งรหัสใหม่');

const resultColumns = (
	unit: string,
	listSheet: SheetName,
	extra: ColumnSpec[] = [],
	noun: SiteNoun = 'จุดเก็บ'
) => [
	col('site_code', true, 'code', 'ข้อความ', `รหัส${noun} ต้องมีอยู่ใน sheet ${listSheet}`),
	col('sample_date', true, 'date', 'YYYY-MM-DD (ค.ศ.)', 'วันที่เก็บตัวอย่าง'),
	...extra,
	col(
		'result',
		true,
		'result',
		`ตัวเลข (${unit}) หรือ "${NOT_DETECTED}"`,
		`ผลตรวจ ถ้า lab รายงานว่าตรวจไม่พบให้กรอกคำว่า ${NOT_DETECTED} ห้ามใส่ ND, <, หรือ 0`
	)
];

export const SHEETS: readonly SheetSpec[] = [
	{
		name: 'village',
		kind: 'village',
		role: 'list',
		title: 'รายชื่อหมู่บ้าน: หนึ่งแถว = หมู่บ้านหนึ่ง',
		columns: [
			col('village_code', true, 'villageCode', 'ตัวเลข 8 หลัก', 'รหัสหมู่บ้านของกรมการปกครอง ห้ามซ้ำ'),
			col('village_name', true, 'text', 'ข้อความ', 'ชื่อหมู่บ้าน'),
			col('moo', false, 'moo', 'ตัวเลข', 'หมู่ที่'),
			col('subdistrict', true, 'text', 'ข้อความ', 'ตำบล'),
			col('district', true, 'text', 'ข้อความ', 'อำเภอ'),
			col('province', true, 'text', 'ข้อความ', 'จังหวัด'),
			col('lat', true, 'lat', 'ทศนิยม WGS84', 'ละติจูดของหมู่บ้าน'),
			col('lon', true, 'lon', 'ทศนิยม WGS84', 'ลองจิจูดของหมู่บ้าน')
		],
		unique: uniqueCode('village_code')
	},
	{
		name: 'village_screening',
		kind: 'village',
		role: 'results',
		title: 'ผลตรวจหมู่บ้าน: ปัสสาวะ total arsenic หนึ่งแถว = หมู่บ้านหนึ่งในวันตรวจหนึ่ง',
		columns: [
			col('village_code', true, 'villageCode', 'ตัวเลข 8 หลัก', 'รหัสหมู่บ้าน ต้องมีอยู่ใน sheet village'),
			col(
				'screening_date',
				true,
				'date',
				'YYYY-MM-DD (ค.ศ.)',
				'วันที่ตรวจ หมู่บ้านเดียวกันห้ามมีสองแถวในวันเดียวกัน'
			),
			col('tested_count', true, 'count', 'จำนวนเต็ม', 'จำนวนคนที่ตรวจ'),
			col('high_count', true, 'count', 'จำนวนเต็ม', 'จำนวนคนที่ค่า ≥ 100 mcg/L ต้องไม่เกิน tested_count')
		],
		unique: {
			columns: ['village_code', 'screening_date'],
			reportOn: 'screening_date',
			problem: 'หมู่บ้านเดียวกันมีผลตรวจซ้ำในวันตรวจเดียวกัน'
		},
		rowChecks: [
			{
				reads: ['tested_count', 'high_count'],
				reportOn: 'high_count',
				problem: 'high_count ต้องไม่เกิน tested_count',
				holds: (cells) => (cells.high_count as number) <= (cells.tested_count as number)
			}
		]
	},
	{
		name: 'water_site',
		kind: 'water',
		role: 'list',
		title: 'จุดเก็บแหล่งน้ำ: หนึ่งแถว = จุดเก็บหนึ่ง',
		columns: SITE_LIST,
		unique: uniqueCode('site_code')
	},
	{
		name: 'water',
		kind: 'water',
		role: 'results',
		title: 'ผลตรวจแหล่งน้ำ: หน่วย mg/L หนึ่งแถว = ตัวอย่างหนึ่ง',
		columns: resultColumns('mg/L', 'water_site')
	},
	{
		name: 'water_supply_site',
		kind: 'water_supply',
		role: 'list',
		title:
			'รายชื่อระบบประปา: หนึ่งแถว = ระบบหนึ่ง (รับเฉพาะน้ำที่ผ่านการผลิตแล้ว น้ำดิบให้กรอกเป็นแหล่งน้ำใน sheet water_site)',
		columns: siteList('ระบบ', 'ระบบที่ยังไม่มีรหัสให้ตั้งรหัสเอง'),
		unique: uniqueCode('site_code')
	},
	{
		name: 'water_supply',
		kind: 'water_supply',
		role: 'results',
		title:
			'ผลตรวจระบบประปา: หน่วย mg/L หนึ่งแถว = ตัวอย่างหนึ่ง (รับเฉพาะน้ำที่ผ่านการผลิตแล้ว น้ำดิบให้กรอกเป็นแหล่งน้ำใน sheet water)',
		columns: resultColumns('mg/L', 'water_supply_site', [], 'ระบบ')
	},
	{
		name: 'drinking_water_site',
		kind: 'drinking_water',
		role: 'list',
		title:
			'จุดเก็บน้ำดื่ม: หนึ่งแถว = จุดเก็บหนึ่ง (รับเฉพาะน้ำที่จัดไว้ให้ดื่มโดยเฉพาะ น้ำจากก๊อกประปาโดยตรงให้กรอกใน sheet water_supply_site น้ำที่เก็บจากแหล่งน้ำโดยตรงให้กรอกใน sheet water_site)',
		columns: SITE_LIST,
		unique: uniqueCode('site_code')
	},
	{
		name: 'drinking_water',
		kind: 'drinking_water',
		role: 'results',
		title:
			'ผลตรวจน้ำดื่ม: หน่วย mg/L หนึ่งแถว = ตัวอย่างหนึ่ง (รับเฉพาะน้ำที่จัดไว้ให้ดื่มโดยเฉพาะ น้ำจากก๊อกประปาโดยตรงให้กรอกใน sheet water_supply น้ำที่เก็บจากแหล่งน้ำโดยตรงให้กรอกใน sheet water)',
		columns: resultColumns('mg/L', 'drinking_water_site')
	},
	{
		name: 'aquatic_animal_site',
		kind: 'aquatic_animal',
		role: 'list',
		title: 'จุดเก็บสัตว์น้ำ: หนึ่งแถว = จุดเก็บหนึ่ง',
		columns: SITE_LIST,
		unique: uniqueCode('site_code')
	},
	{
		name: 'aquatic_animal',
		kind: 'aquatic_animal',
		role: 'results',
		title: 'ผลตรวจสัตว์น้ำ: หน่วย mg/kg น้ำหนักเปียก หนึ่งแถว = ตัวอย่างหนึ่ง',
		columns: resultColumns('mg/kg', 'aquatic_animal_site', [
			col('species', true, 'text', 'ข้อความ', 'ชนิดสัตว์ เช่น ปลานิล หอยขม'),
			col('tissue', true, 'choice', 'ตัวเลือก', 'ส่วนที่ตรวจ', TISSUES),
			col(
				'arsenic_form',
				true,
				'choice',
				'ตัวเลือก',
				'total หรือ inorganic ผล total ที่ ≥ 2 mg/kg จะแสดงเป็น "ต้องตรวจ inorganic"',
				ARSENIC_FORMS
			)
		])
	},
	{
		name: 'sediment_site',
		kind: 'sediment',
		role: 'list',
		title: 'จุดเก็บตะกอนท้องน้ำ: หนึ่งแถว = จุดเก็บหนึ่ง (รับเฉพาะตะกอนท้องน้ำ ไม่รับดินทั่วไป)',
		columns: SITE_LIST,
		unique: uniqueCode('site_code')
	},
	{
		name: 'sediment',
		kind: 'sediment',
		role: 'results',
		title: 'ผลตรวจตะกอนท้องน้ำ: หน่วย mg/kg น้ำหนักแห้ง หนึ่งแถว = ตัวอย่างหนึ่ง',
		columns: resultColumns('mg/kg', 'sediment_site')
	},
	{
		name: 'agricultural_produce_site',
		kind: 'agricultural_produce',
		role: 'list',
		title: 'จุดเก็บผลิตผลทางการเกษตร: หนึ่งแถว = จุดเก็บหนึ่ง (รับเฉพาะข้าวและพืชอื่นที่คนกิน)',
		columns: SITE_LIST,
		unique: uniqueCode('site_code')
	},
	{
		name: 'agricultural_produce',
		kind: 'agricultural_produce',
		role: 'results',
		title:
			'ผลตรวจผลิตผลทางการเกษตร: หน่วย mg/kg หนึ่งแถว = ตัวอย่างหนึ่ง (รับเฉพาะข้าวขัดสี ข้าวกล้อง และพืชอื่นที่คนกิน ไม่รับข้าวเปลือก)',
		columns: resultColumns('mg/kg', 'agricultural_produce_site', [
			col(
				'produce_group',
				true,
				'choice',
				'ตัวเลือก',
				'กลุ่มผลิตผล ใช้เลือกเกณฑ์ของตัวอย่าง ไม่รับข้าวเปลือก',
				PRODUCE_GROUP_CHOICES
			),
			col('produce_name', true, 'text', 'ข้อความ', 'ชื่อผลิตผล เช่น ข้าวหอมมะลิ ผักบุ้ง'),
			col(
				'arsenic_form',
				true,
				'choice',
				'ตัวเลือก',
				'total หรือ inorganic พืชอื่นรับเฉพาะ total ผล total ของข้าวที่ถึงเกณฑ์ของกลุ่มจะแสดงเป็น "ต้องตรวจ inorganic"',
				ARSENIC_FORMS
			)
		]),
		rowChecks: [
			{
				reads: ['produce_group', 'arsenic_form'],
				reportOn: 'arsenic_form',
				problem: `${PRODUCE_GROUP_LABEL.other_crop}รับเฉพาะผล total`,
				holds: (cells) =>
					cells.produce_group !== PRODUCE_GROUP_LABEL.other_crop || cells.arsenic_form === 'total'
			}
		]
	}
];

export const SHEET_BY_NAME = new Map(SHEETS.map((sheet) => [sheet.name, sheet]));

export function isSheetName(name: string): name is SheetName {
	return SHEET_BY_NAME.has(name as SheetName);
}

/** The column holding the list sheet's unique code: `village_code` or `site_code`. */
export function codeColumn(kind: DataKind): 'village_code' | 'site_code' {
	return kind === 'village' ? 'village_code' : 'site_code';
}

/** The registry must name every contract sheet once, in DATA_KINDS pair order. */
const expectedOrder = DATA_KINDS.flatMap((kind) => [
	SHEET_PAIRS[kind].list,
	SHEET_PAIRS[kind].results
]);
if (SHEETS.map((sheet) => sheet.name).join() !== expectedOrder.join()) {
	throw new Error('SHEETS does not match SHEET_PAIRS');
}

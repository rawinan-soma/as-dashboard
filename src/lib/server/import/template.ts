import ExcelJS from 'exceljs';
import { appConfig } from '$lib/config';
import { PRODUCE_GROUPS, PRODUCE_GROUP_LABEL } from '$lib/domain/model';
import { NOT_DETECTED, SHEETS, type CellType } from './sheets';

const REQUIRED_FILL = 'FFF4CCCC';
const OPTIONAL_FILL = 'FFD9EAD3';
const TEXT_CELLS: ReadonlySet<CellType> = new Set(['code', 'villageCode', 'date']);
const FORMATTED_ROWS = { from: 3, to: 500 };
const VALIDATED_ROWS = { from: 3, to: 5000 };

const { groups: produceLimits, unit: produceUnit } = appConfig.thresholds.agricultural_produce;
const PRODUCE_LIMITS = PRODUCE_GROUPS.map((group) => {
	const { limit, appliesTo } = produceLimits[group];
	return `${PRODUCE_GROUP_LABEL[group]} ${limit} ${produceUnit} (${appliesTo})`;
}).join(', ');

const README: [text: string, bold?: true][] = [
	['Template นำเข้าข้อมูล dashboard แผนที่สารหนู', true],
	['หัวตาราง: สีแดง = ต้องกรอก, สีเขียว = ไม่บังคับ ห้ามเปลี่ยนชื่อ sheet หรือหัวคอลัมน์'],
	['แต่ละชนิดมี 2 sheet คู่กัน: รายชื่อ (village, *_site) และผลตรวจ ชื่อ พิกัด และที่อยู่ กรอกใน sheet รายชื่อเท่านั้น'],
	['ผลตรวจต้องอ้างรหัสที่มีใน sheet รายชื่อของชนิดเดียวกัน ที่เดียวกันที่เก็บหลายชนิด ให้กรอกในรายชื่อของแต่ละชนิด'],
	[
		'แหล่งน้ำ (water_site, water): น้ำที่เก็บจากแหล่งน้ำโดยตรง เช่น แม่น้ำหรือบ่อน้ำ แม้มีคนดื่ม และน้ำดิบก่อนเข้าระบบประปา'
	],
	[
		'ระบบประปา (water_supply_site, water_supply): หนึ่งแถวในรายชื่อ = ระบบหนึ่ง ไม่ใช่ก๊อกหนึ่ง ผลจากหลายจุดในระบบเดียวกันใช้รหัสระบบเดียวกัน กรอกเฉพาะน้ำที่ผ่านการผลิตแล้ว น้ำดิบให้กรอกเป็นแหล่งน้ำ (water_site, water)'
	],
	[
		'น้ำดื่ม (drinking_water_site, drinking_water): น้ำที่จัดไว้ให้ดื่มโดยเฉพาะ เช่น น้ำบรรจุขวด น้ำจากตู้หยอดเหรียญ หรือน้ำที่ผ่านเครื่องกรอง หนึ่งแถวในรายชื่อ = จุดที่เก็บน้ำหนึ่งจุด น้ำจากก๊อกประปาโดยตรงให้กรอกเป็นระบบประปา และน้ำที่เก็บจากแหล่งน้ำโดยตรงให้กรอกเป็นแหล่งน้ำ แม้มีคนดื่ม'
	],
	[
		`ผลิตผลทางการเกษตร (agricultural_produce_site, agricultural_produce): ข้าวและพืชอื่นที่คนกิน ไม่รวมปศุสัตว์และสัตว์น้ำ ไม่รับข้าวเปลือก เกณฑ์ขึ้นกับ produce_group คือ ${PRODUCE_LIMITS} ข้าวทั้งสองกลุ่มรับทั้งผล total และ inorganic ส่วนพืชอื่นรับเฉพาะผล total`
	],
	['พิกัดใช้ lat/lon ทศนิยม WGS84 วันที่ใช้ YYYY-MM-DD ค.ศ.'],
	[`ผลที่ lab รายงานว่าตรวจไม่พบ: กรอกคำว่า ${NOT_DETECTED} ในช่อง result`],
	['หมู่บ้าน จุดเก็บ หรือระบบประปาที่ยังไม่มีผลตรวจ: ใส่ในรายชื่อได้ แต่จะไม่แสดงบนแผนที่'],
	[''],
	['การนำเข้า', true],
	['นำเข้าแล้วข้อมูลเดิมของชนิดที่อยู่ในไฟล์ถูกแทนที่ทั้งหมด ไฟล์จึงต้องมีข้อมูลทุกวันตรวจของชนิดนั้น ไม่ใช่เฉพาะรอบใหม่'],
	[
		'ชนิดที่ไม่ต้องการแก้ ให้ลบทั้งคู่ sheet ออกจากไฟล์ ข้อมูลเดิมจะไม่ถูกแตะ ถ้ามี sheet ของชนิดใดไม่ครบคู่ ระบบปฏิเสธทั้งไฟล์'
	],
	['ถ้ามีแถวผิดแม้แถวเดียว ระบบไม่นำเข้าอะไรเลย และแสดงทุกจุดที่ผิดพร้อม sheet แถว และคอลัมน์'],
	[''],
	['พจนานุกรมคอลัมน์', true]
];

interface RangeValidations {
	dataValidations: { add(range: string, validation: ExcelJS.DataValidation): void };
}

const README_WIDTHS = [22, 16, 10, 28, 70, 30];

/** The blank import template: the อ่านก่อน sheet, then every data sheet with no rows. */
export async function buildTemplate(): Promise<Uint8Array<ArrayBuffer>> {
	const workbook = new ExcelJS.Workbook();

	const readme = workbook.addWorksheet('อ่านก่อน');
	for (const [text, bold] of README) {
		const row = readme.addRow([text]);
		if (bold) row.getCell(1).font = { bold: true };
	}
	readme.addRow(['sheet', 'column', 'ต้องกรอก', 'รูปแบบ', 'คำอธิบาย', 'ค่าที่ใช้ได้']).font = {
		bold: true
	};
	for (const sheet of SHEETS) {
		for (const column of sheet.columns) {
			readme.addRow([
				sheet.name,
				column.name,
				column.required ? 'ใช่' : '',
				column.format,
				column.description,
				column.choices?.join(', ') ?? ''
			]);
		}
	}
	README_WIDTHS.forEach((width, index) => (readme.getColumn(index + 1).width = width));

	for (const sheet of SHEETS) {
		const worksheet = workbook.addWorksheet(sheet.name, {
			views: [{ state: 'frozen', xSplit: 0, ySplit: 2, topLeftCell: 'A3' }]
		});
		worksheet.addRow([sheet.title]).getCell(1).font = { bold: true };
		const header = worksheet.addRow(sheet.columns.map((column) => column.name));

		sheet.columns.forEach((column, index) => {
			const cell = header.getCell(index + 1);
			cell.font = { bold: true };
			cell.alignment = { horizontal: 'center' };
			cell.fill = {
				type: 'pattern',
				pattern: 'solid',
				fgColor: { argb: column.required ? REQUIRED_FILL : OPTIONAL_FILL }
			};
			const sheetColumn = worksheet.getColumn(index + 1);
			sheetColumn.width = Math.max(14, column.name.length + 4);

			if (column.choices) {
				const letter = sheetColumn.letter;
				// ExcelJS supports a range here but leaves `dataValidations` out of its typings.
				(worksheet as unknown as RangeValidations).dataValidations.add(
					`${letter}${VALIDATED_ROWS.from}:${letter}${VALIDATED_ROWS.to}`,
					{
						type: 'list',
						allowBlank: !column.required,
						formulae: [`"${column.choices.join(',')}"`]
					}
				);
			}
			if (TEXT_CELLS.has(column.cell)) {
				for (let row = FORMATTED_ROWS.from; row <= FORMATTED_ROWS.to; row++) {
					worksheet.getCell(row, index + 1).numFmt = '@';
				}
			}
		});
	}

	return new Uint8Array(await workbook.xlsx.writeBuffer());
}

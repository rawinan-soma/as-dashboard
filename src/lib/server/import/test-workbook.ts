import ExcelJS from 'exceljs';

export type TestCell = string | number | Date | null;
/** Header then data rows; row 1 gets a title, so data starts at Excel row 3. */
export type TestSheet = { header: string[]; rows: TestCell[][] };

export async function workbookBytes(sheets: Record<string, TestSheet>): Promise<Uint8Array> {
	const workbook = new ExcelJS.Workbook();
	workbook.addWorksheet('อ่านก่อน').addRow(['ignored']);
	for (const [name, { header, rows }] of Object.entries(sheets)) {
		const worksheet = workbook.addWorksheet(name);
		worksheet.addRow([`title of ${name}`]);
		worksheet.addRow(header);
		for (const row of rows) worksheet.addRow(row);
	}
	return new Uint8Array(await workbook.xlsx.writeBuffer());
}

/** A complete, valid file: every kind, two places each, made-up codes starting with 88. */
export function validSheets(): Record<string, TestSheet> {
	const siteHeader = ['site_code', 'site_name', 'lat', 'lon'];
	const resultHeader = ['site_code', 'sample_date', 'result'];
	return {
		village: {
			header: [
				'village_code',
				'village_name',
				'moo',
				'subdistrict',
				'district',
				'province',
				'lat',
				'lon'
			],
			rows: [
				['88000001', 'บ้านทดสอบหนึ่ง', 1, 'ตำบลทดสอบ', 'อำเภอทดสอบ', 'จังหวัดทดสอบ', 14.1, 100.1],
				['88000002', 'บ้านทดสอบสอง', null, 'ตำบลทดสอบ', 'อำเภอทดสอบ', 'จังหวัดทดสอบ', 14.2, 100.2]
			]
		},
		village_screening: {
			header: ['village_code', 'screening_date', 'tested_count', 'high_count'],
			rows: [
				['88000001', '2026-03-15', 120, 3],
				['88000001', '2026-09-10', 110, 1],
				['88000002', '2026-03-16', 85, 0]
			]
		},
		water_site: {
			header: siteHeader,
			rows: [
				['W-1', 'บ่อทดสอบ', 14.3, 100.3],
				['W-2', 'ห้วยทดสอบ', 14.4, 100.4]
			]
		},
		water: {
			header: resultHeader,
			rows: [
				['W-1', '2026-04-01', 0.012],
				['W-1', '2026-04-01', 0.009],
				['W-2', '2026-04-01', 'ตรวจไม่พบ']
			]
		},
		aquatic_animal_site: { header: siteHeader, rows: [['A-1', 'บ่อเลี้ยงทดสอบ', 14.5, 100.5]] },
		aquatic_animal: {
			header: ['site_code', 'sample_date', 'species', 'tissue', 'arsenic_form', 'result'],
			rows: [
				['A-1', '2026-04-02', 'ปลานิล', 'เนื้อ', 'inorganic', 0.35],
				['A-1', '2026-04-02', 'หอยขม', 'ทั้งตัว', 'total', 2.4]
			]
		},
		sediment_site: { header: siteHeader, rows: [['S-1', 'ท้องห้วยทดสอบ', 14.6, 100.6]] },
		sediment: { header: resultHeader, rows: [['S-1', '2026-04-03', 12.5]] }
	};
}

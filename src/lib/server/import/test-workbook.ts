import { randomBytes } from 'node:crypto';
import ExcelJS from 'exceljs';
import { MAX_ROWS } from '../../import/contract.ts';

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
		water_supply_site: {
			header: siteHeader,
			rows: [
				['P-1', 'ระบบประปาทดสอบหนึ่ง', 14.7, 100.7],
				['P-2', 'ระบบประปาทดสอบสอง', 14.8, 100.8]
			]
		},
		water_supply: {
			header: resultHeader,
			rows: [
				['P-1', '2026-04-04', 0.011],
				['P-1', '2026-04-04', 0.002],
				['P-2', '2026-04-04', 'ตรวจไม่พบ']
			]
		},
		drinking_water_site: {
			header: siteHeader,
			rows: [
				['D-1', 'ตู้น้ำดื่มทดสอบ', 14.9, 100.9],
				['D-2', 'เครื่องกรองน้ำทดสอบ', 15, 101]
			]
		},
		drinking_water: {
			header: resultHeader,
			rows: [
				['D-1', '2026-04-05', 0.013],
				['D-1', '2026-04-05', 0.004],
				['D-2', '2026-04-05', 'ตรวจไม่พบ']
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
		sediment: { header: resultHeader, rows: [['S-1', '2026-04-03', 12.5]] },
		agricultural_produce_site: {
			header: siteHeader,
			rows: [
				['R-1', 'ตลาดทดสอบ', 15.1, 101.1],
				['R-2', 'โรงสีทดสอบ', 15.2, 101.2],
				['R-3', 'แผงผักทดสอบ', 15.3, 101.3]
			]
		},
		// One total value in each produce group: only polished rice reaches its limit.
		agricultural_produce: {
			header: [
				'site_code',
				'sample_date',
				'produce_group',
				'produce_name',
				'arsenic_form',
				'result'
			],
			rows: [
				['R-1', '2026-04-06', 'ข้าวขัดสี', 'ข้าวหอมมะลิ', 'total', 0.25],
				['R-2', '2026-04-06', 'ข้าวกล้อง', 'ข้าวกล้องหอมนิล', 'total', 0.25],
				['R-3', '2026-04-06', 'พืชอื่น', 'ผักบุ้ง', 'total', 0.25],
				['R-3', '2026-04-06', 'ข้าวขัดสี', 'ข้าวเหนียว', 'inorganic', 'ตรวจไม่พบ']
			]
		}
	};
}

const LIMIT_PLACES = {
	village: 400,
	water: 100,
	water_supply: 50,
	drinking_water: 50,
	aquatic_animal: 50,
	sediment: 100,
	agricultural_produce: 50
};
const LIMIT_RESULTS = {
	village: 30,
	water: 80,
	water_supply: 80,
	drinking_water: 80,
	aquatic_animal: 80,
	agricultural_produce: 80
};

const PRODUCE = [
	['ข้าวขัดสี', 'ข้าวหอมมะลิ', 0.2],
	['ข้าวกล้อง', 'ข้าวกล้องหอมนิล', 0.35],
	['พืชอื่น', 'ผักบุ้ง', 2]
] as const;

/**
 * A valid file of exactly MAX_ROWS data rows, the pilot target of NFR-14 and NFR-15: 800 made-up
 * places in a grid over northern Thailand, codes starting with 88, results spread over 30 months and
 * around the thresholds. The same rows every call.
 */
export function limitSheets(): Record<string, TestSheet> {
	const sheets = validSheets();
	const gridPoint = (i: number, count: number, offset: number): [number, number] => {
		const columns = Math.ceil(Math.sqrt(count));
		const lat = 19.6 + offset + (Math.floor(i / columns) / columns) * 0.6;
		const lon = 99.6 + offset + ((i % columns) / columns) * 0.8;
		return [Number(lat.toFixed(5)), Number(lon.toFixed(5))];
	};
	// 30 months, January 2024 to June 2026.
	const month = (n: number) => {
		const k = n % 30;
		return `${2024 + Math.floor(k / 12)}-${String((k % 12) + 1).padStart(2, '0')}-15`;
	};
	const range = (n: number) => Array.from({ length: n }, (_, i) => i);

	const villages = range(LIMIT_PLACES.village).map((i) => `88${String(i + 1).padStart(6, '0')}`);
	sheets.village.rows = villages.map((code, i) => [
		code,
		`บ้านจำลอง ${i + 1}`,
		(i % 20) + 1,
		'ตำบลจำลอง',
		'อำเภอจำลอง',
		'จังหวัดจำลอง',
		...gridPoint(i, villages.length, 0)
	]);
	sheets.village_screening.rows = villages.flatMap((code, v) =>
		range(LIMIT_RESULTS.village).map((n) => {
			const tested = 50 + ((v + n) % 150);
			return [code, month(n), tested, (v * 7 + n * 3) % Math.ceil(tested / 10)];
		})
	);

	const sites = (prefix: string, count: number, offset: number) =>
		range(count).map((i) => {
			const code = `${prefix}-${i + 1}`;
			return { code, row: [code, `จุดจำลอง ${code}`, ...gridPoint(i, count, offset)] };
		});
	const results = (codes: string[], perSite: number) =>
		codes.flatMap((code, s) => range(perSite).map((n) => ({ code, s, n })));

	const waterResults = (codes: string[], perSite: number) =>
		results(codes, perSite).map(({ code, s, n }) => [
			code,
			month(n),
			(s + n) % 9 === 0 ? 'ตรวจไม่พบ' : Number((((s * 13 + n * 7) % 60) / 1000).toFixed(3))
		]);

	const water = sites('W', LIMIT_PLACES.water, 0.01);
	sheets.water_site.rows = water.map((site) => site.row);
	sheets.water.rows = waterResults(
		water.map((site) => site.code),
		LIMIT_RESULTS.water
	);

	const systems = sites('P', LIMIT_PLACES.water_supply, 0.04);
	sheets.water_supply_site.rows = systems.map((site) => site.row);
	sheets.water_supply.rows = waterResults(
		systems.map((site) => site.code),
		LIMIT_RESULTS.water_supply
	);

	const drinking = sites('D', LIMIT_PLACES.drinking_water, 0.05);
	sheets.drinking_water_site.rows = drinking.map((site) => site.row);
	sheets.drinking_water.rows = waterResults(
		drinking.map((site) => site.code),
		LIMIT_RESULTS.drinking_water
	);

	const aquatic = sites('A', LIMIT_PLACES.aquatic_animal, 0.02);
	const species = ['ปลานิล', 'หอยขม', 'ปลาตะเพียน', 'กุ้งฝอย'];
	const tissues = ['เนื้อ', 'ทั้งตัว', 'อื่นๆ'];
	sheets.aquatic_animal_site.rows = aquatic.map((site) => site.row);
	sheets.aquatic_animal.rows = results(
		aquatic.map((site) => site.code),
		LIMIT_RESULTS.aquatic_animal
	).map(({ code, s, n }) => [
		code,
		month(n),
		species[(s + n) % species.length],
		tissues[n % tissues.length],
		n % 2 === 0 ? 'inorganic' : 'total',
		Number((((s * 11 + n * 5) % 40) / 10).toFixed(1))
	]);

	const produce = sites('R', LIMIT_PLACES.agricultural_produce, 0.06);
	sheets.agricultural_produce_site.rows = produce.map((site) => site.row);
	sheets.agricultural_produce.rows = results(
		produce.map((site) => site.code),
		LIMIT_RESULTS.agricultural_produce
	).map(({ code, s, n }) => {
		const [group, name, limit] = PRODUCE[(s + n) % PRODUCE.length];
		return [
			code,
			month(n),
			group,
			name,
			group === 'พืชอื่น' || n % 2 === 0 ? 'total' : 'inorganic',
			Number((((s * 11 + n * 5) % 40) * (limit / 20)).toFixed(3))
		];
	});

	const sediment = sites('S', LIMIT_PLACES.sediment, 0.03);
	sheets.sediment_site.rows = sediment.map((site) => site.row);
	const sedimentRows =
		MAX_ROWS -
		Object.entries(sheets)
			.filter(([name]) => name !== 'sediment')
			.reduce((sum, [, sheet]) => sum + sheet.rows.length, 0);
	sheets.sediment.rows = range(sedimentRows).map((i) => [
		sediment[i % sediment.length].code,
		month(Math.floor(i / sediment.length)),
		Number((((i * 17) % 300) / 10).toFixed(1))
	]);
	return sheets;
}

/**
 * Pads a workbook to exactly `size` bytes with a picture of random bytes on its first sheet, which
 * the importer ignores, so the file stays valid.
 */
export async function padWorkbook(valid: Uint8Array, size: number): Promise<Uint8Array> {
	const padded = async (pictureBytes: number) => {
		const workbook = new ExcelJS.Workbook();
		await workbook.xlsx.load(valid as unknown as ArrayBuffer);
		const picture = workbook.addImage({
			buffer: randomBytes(pictureBytes) as unknown as ExcelJS.Buffer,
			extension: 'png'
		});
		workbook.worksheets[0].addImage(picture, 'C3:D4');
		return new Uint8Array(await workbook.xlsx.writeBuffer());
	};
	let pictureBytes = size - valid.length;
	let bytes = await padded(pictureBytes);
	for (let tries = 0; tries < 5 && bytes.length !== size; tries++) {
		pictureBytes += size - bytes.length;
		bytes = await padded(pictureBytes);
	}
	if (bytes.length !== size) throw new Error(`could not pad to ${size} bytes; got ${bytes.length}`);
	return bytes;
}

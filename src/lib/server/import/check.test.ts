import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { parseIsoDate } from '$lib/domain/dates';
import { MAX_FILE_BYTES } from '$lib/import/contract';
import { checkFile } from './check-file';
import { buildTemplate } from './template';
import { validSheets, workbookBytes, type TestSheet } from './test-workbook';

const today = parseIsoDate('2026-12-09');

async function check(sheets: Record<string, TestSheet>, fileName = 'data.xlsx') {
	return checkFile(fileName, await workbookBytes(sheets), today);
}

function edit(change: (sheets: Record<string, TestSheet>) => void) {
	const sheets = validSheets();
	change(sheets);
	return sheets;
}

async function groupsOf(sheets: Record<string, TestSheet>) {
	const result = await check(sheets);
	if (result.step !== 'invalid') throw new Error(`expected invalid, got ${result.step}`);
	return result.groups;
}

describe('a file that passes every check', () => {
	it('is ready with the rows of every kind it holds', async () => {
		const result = await check(validSheets());
		expect(result.step).toBe('ready');
		if (result.step !== 'ready') return;
		const counts = Object.fromEntries(
			Object.entries(result.data).map(([kind, rows]) => [
				kind,
				[rows.places.length, rows.results.length]
			])
		);
		expect(counts).toEqual({
			village: [2, 3],
			water: [2, 3],
			water_supply: [2, 3],
			drinking_water: [2, 3],
			aquatic_animal: [1, 2],
			sediment: [1, 1],
			agricultural_produce: [3, 4]
		});
	});

	it('reads ตรวจไม่พบ as a below-detection result with no number', async () => {
		const result = await check(validSheets());
		if (result.step !== 'ready') throw new Error(result.step);
		expect(result.data.water?.results[2]).toMatchObject({
			siteCode: 'W-2',
			result: null,
			belowDetection: true,
			species: null
		});
		expect(result.data.aquatic_animal?.results[0]).toMatchObject({
			species: 'ปลานิล',
			tissue: 'เนื้อ',
			arsenicForm: 'inorganic',
			result: 0.35,
			belowDetection: false
		});
	});

	it('reads the produce group, crop name and arsenic form of a produce sample', async () => {
		const result = await check(validSheets());
		if (result.step !== 'ready') throw new Error(result.step);
		const rows = result.data.agricultural_produce!.results;
		expect(rows.map((row) => row.produceGroup)).toEqual([
			'polished_rice',
			'husked_rice',
			'other_crop',
			'polished_rice'
		]);
		expect(rows[3]).toEqual({
			medium: 'agricultural_produce',
			siteCode: 'R-3',
			sampleDate: '2026-04-06',
			result: null,
			belowDetection: true,
			species: null,
			tissue: null,
			arsenicForm: 'inorganic',
			produceGroup: 'polished_rice',
			produceName: 'ข้าวเหนียว'
		});
	});

	it('accepts an Excel date cell and a numeric village code, and ignores unknown columns', async () => {
		const result = await check(
			edit((sheets) => {
				sheets.village.rows[0][0] = 88000001;
				sheets.village_screening.header.push('note');
				sheets.village_screening.rows[0] = [
					88000001,
					new Date(Date.UTC(2026, 2, 15)),
					120,
					3,
					'free text'
				];
			})
		);
		if (result.step !== 'ready') throw new Error(JSON.stringify(result));
		expect(result.data.village?.results[0]).toEqual({
			villageCode: '88000001',
			screeningDate: '2026-03-15',
			testedCount: 120,
			highCount: 3
		});
	});

	it('only carries the kinds whose pair is in the file', async () => {
		const { village, village_screening } = validSheets();
		const result = await check({ village, village_screening });
		if (result.step !== 'ready') throw new Error(result.step);
		expect(Object.keys(result.data)).toEqual(['village']);
	});
});

describe('a file made with an earlier template', () => {
	it.each([
		{
			added: ['water_supply', 'drinking_water', 'agricultural_produce'],
			kinds: ['village', 'water', 'aquatic_animal', 'sediment']
		},
		{
			added: ['drinking_water', 'agricultural_produce'],
			kinds: ['village', 'water', 'water_supply', 'aquatic_animal', 'sediment']
		},
		{
			added: ['agricultural_produce'],
			kinds: ['village', 'water', 'water_supply', 'drinking_water', 'aquatic_animal', 'sediment']
		}
	])('is ready without $added and carries only its own kinds', async ({ added, kinds }) => {
		const sheets = validSheets();
		for (const kind of added) {
			delete sheets[`${kind}_site`];
			delete sheets[kind];
		}
		expect(Object.keys(sheets)).toHaveLength(2 * kinds.length);
		const result = await check(sheets);
		if (result.step !== 'ready') throw new Error(result.step);
		expect(Object.keys(result.data)).toEqual(kinds);
	});
});

describe('a file with bad rows', () => {
	it('names the sheet, Excel row and column of one bad cell among good rows', async () => {
		const groups = await groupsOf(edit((sheets) => (sheets.water.rows[1][2] = 'สูง')));
		expect(groups).toEqual([
			{ sheet: 'water', column: 'result', problem: 'ต้องเป็นตัวเลข หรือคำว่า ตรวจไม่พบ', rows: [4] }
		]);
	});

	it('names the ระบบประปา sheet, Excel row and column of each bad cell', async () => {
		const groups = await groupsOf(
			edit((sheets) => {
				sheets.water_supply_site.rows[1][2] = 'north';
				sheets.water_supply.rows[2][0] = 'W-1';
			})
		);
		expect(groups).toEqual([
			{ sheet: 'water_supply_site', column: 'lat', problem: 'ต้องเป็นตัวเลขทศนิยม', rows: [4] },
			{
				sheet: 'water_supply',
				column: 'site_code',
				problem: 'ไม่มีรหัสนี้ใน sheet water_supply_site',
				rows: [5]
			}
		]);
	});

	it('names the น้ำดื่ม sheet, Excel row and column of each bad cell', async () => {
		const groups = await groupsOf(
			edit((sheets) => {
				sheets.drinking_water_site.rows[1][2] = 'north';
				sheets.drinking_water.rows[2][0] = 'P-1';
			})
		);
		expect(groups).toEqual([
			{ sheet: 'drinking_water_site', column: 'lat', problem: 'ต้องเป็นตัวเลขทศนิยม', rows: [4] },
			{
				sheet: 'drinking_water',
				column: 'site_code',
				problem: 'ไม่มีรหัสนี้ใน sheet drinking_water_site',
				rows: [5]
			}
		]);
	});

	it('names the ผลิตผลทางการเกษตร sheet, Excel row and column of each bad cell', async () => {
		const groups = await groupsOf(
			edit((sheets) => {
				sheets.agricultural_produce_site.rows[1][2] = 'north';
				const { rows } = sheets.agricultural_produce;
				rows[0][2] = 'ข้าวเปลือก';
				rows[1][3] = null;
				rows[2][4] = 'inorganic';
				rows[3][0] = 'S-1';
			})
		);
		expect(groups).toEqual([
			{
				sheet: 'agricultural_produce_site',
				column: 'lat',
				problem: 'ต้องเป็นตัวเลขทศนิยม',
				rows: [4]
			},
			{
				sheet: 'agricultural_produce',
				column: 'site_code',
				problem: 'ไม่มีรหัสนี้ใน sheet agricultural_produce_site',
				rows: [6]
			},
			{
				sheet: 'agricultural_produce',
				column: 'produce_group',
				problem: 'ต้องเป็นค่าใดค่าหนึ่งต่อไปนี้: ข้าวขัดสี, ข้าวกล้อง, พืชอื่น',
				rows: [3]
			},
			{
				sheet: 'agricultural_produce',
				column: 'produce_name',
				problem: 'ช่องนี้ต้องกรอก แต่ว่างอยู่',
				rows: [4]
			},
			{
				sheet: 'agricultural_produce',
				column: 'arsenic_form',
				problem: 'พืชอื่นรับเฉพาะผล total',
				rows: [5]
			}
		]);
	});

	it('refuses a produce group that is none of the three, and a blank group or form', async () => {
		const groups = await groupsOf(
			edit((sheets) => {
				const { rows } = sheets.agricultural_produce;
				rows[0][2] = 'polished_rice';
				rows[1][2] = null;
				rows[2][4] = null;
			})
		);
		expect(groups.map((g) => [g.column, g.rows])).toEqual([
			['produce_group', [3]],
			['produce_group', [4]],
			['arsenic_form', [5]]
		]);
	});

	it('groups the same problem across rows and keeps different kinds apart', async () => {
		const groups = await groupsOf(
			edit((sheets) => {
				sheets.village.rows[0][6] = 'north';
				sheets.village.rows[1][6] = 'south';
				sheets.sediment.rows[0][2] = -1;
				sheets.water.rows[0][1] = null;
			})
		);
		expect(groups).toEqual([
			{ sheet: 'village', column: 'lat', problem: 'ต้องเป็นตัวเลขทศนิยม', rows: [3, 4] },
			{ sheet: 'water', column: 'sample_date', problem: 'ช่องนี้ต้องกรอก แต่ว่างอยู่', rows: [3] },
			{ sheet: 'sediment', column: 'result', problem: 'ต้องไม่ติดลบ', rows: [3] }
		]);
	});

	it('refuses a Buddhist-era year', async () => {
		const groups = await groupsOf(
			edit((sheets) => (sheets.village_screening.rows[0][1] = '2569-03-15'))
		);
		expect(groups).toEqual([
			{
				sheet: 'village_screening',
				column: 'screening_date',
				problem: 'ปีต้องเป็น ค.ศ. ไม่ใช่ พ.ศ. เช่น 2026 ไม่ใช่ 2569',
				rows: [3]
			}
		]);
	});

	it('refuses a date after today in Bangkok and a date that is not on the calendar', async () => {
		const groups = await groupsOf(
			edit((sheets) => {
				sheets.water.rows[0][1] = '2026-12-10';
				sheets.water.rows[1][1] = '2026-02-30';
			})
		);
		expect(groups).toEqual([
			{ sheet: 'water', column: 'sample_date', problem: 'วันที่ต้องไม่เลยวันนี้', rows: [3] },
			{
				sheet: 'water',
				column: 'sample_date',
				problem: 'วันที่ต้องอยู่ในรูปแบบ YYYY-MM-DD ปี ค.ศ. เช่น 2026-03-15',
				rows: [4]
			}
		]);
	});

	it('refuses high_count above tested_count', async () => {
		const groups = await groupsOf(edit((sheets) => (sheets.village_screening.rows[2][3] = 86)));
		expect(groups).toEqual([
			{
				sheet: 'village_screening',
				column: 'high_count',
				problem: 'high_count ต้องไม่เกิน tested_count',
				rows: [5]
			}
		]);
	});

	it('refuses a result whose site_code is not in the list sheet of the same kind', async () => {
		const groups = await groupsOf(edit((sheets) => (sheets.aquatic_animal.rows[1][0] = 'W-1')));
		expect(groups).toEqual([
			{
				sheet: 'aquatic_animal',
				column: 'site_code',
				problem: 'ไม่มีรหัสนี้ใน sheet aquatic_animal_site',
				rows: [4]
			}
		]);
	});

	it('refuses two screenings of one village on one date, and a repeated code', async () => {
		const groups = await groupsOf(
			edit((sheets) => {
				sheets.village_screening.rows[1][1] = '2026-03-15';
				sheets.water_site.rows.push(['W-1', 'บ่อซ้ำ', 14.3, 100.3]);
			})
		);
		expect(groups).toEqual([
			{
				sheet: 'village_screening',
				column: 'screening_date',
				problem: 'หมู่บ้านเดียวกันมีผลตรวจซ้ำในวันตรวจเดียวกัน',
				rows: [3, 4]
			},
			{
				sheet: 'water_site',
				column: 'site_code',
				problem: 'รหัสนี้ซ้ำกับแถวอื่นใน sheet เดียวกัน',
				rows: [3, 5]
			}
		]);
	});

	it('accepts several samples from one site on one date', async () => {
		expect((await check(validSheets())).step).toBe('ready');
	});

	it('refuses a coordinate outside Thailand', async () => {
		const groups = await groupsOf(
			edit((sheets) => {
				sheets.sediment_site.rows[0][2] = 21;
				sheets.sediment_site.rows[0][3] = 96;
			})
		);
		expect(groups).toEqual([
			{
				sheet: 'sediment_site',
				column: 'lat',
				problem: 'ละติจูดต้องอยู่ในประเทศไทย ระหว่าง 5.6 ถึง 20.5',
				rows: [3]
			},
			{
				sheet: 'sediment_site',
				column: 'lon',
				problem: 'ลองจิจูดต้องอยู่ในประเทศไทย ระหว่าง 97.3 ถึง 105.7',
				rows: [3]
			}
		]);
	});

	it('checks village codes, whole counts and the aquatic choices', async () => {
		const groups = await groupsOf(
			edit((sheets) => {
				sheets.village.rows[1][0] = '8800002';
				sheets.village_screening.rows[2][0] = '8800002';
				sheets.village_screening.rows[0][2] = 12.5;
				sheets.aquatic_animal.rows[0][3] = 'หัว';
				sheets.aquatic_animal.rows[0][4] = 'organic';
			})
		);
		expect(groups.map((g) => [g.sheet, g.column, g.problem, g.rows])).toEqual([
			['village', 'village_code', 'รหัสหมู่บ้านต้องเป็นตัวเลข 8 หลัก', [4]],
			['village_screening', 'village_code', 'รหัสหมู่บ้านต้องเป็นตัวเลข 8 หลัก', [5]],
			['village_screening', 'tested_count', 'ต้องเป็นจำนวนเต็ม', [3]],
			['aquatic_animal', 'tissue', 'ต้องเป็นค่าใดค่าหนึ่งต่อไปนี้: เนื้อ, ทั้งตัว, อื่นๆ', [3]],
			['aquatic_animal', 'arsenic_form', 'ต้องเป็นค่าใดค่าหนึ่งต่อไปนี้: total, inorganic', [3]]
		]);
	});
});

describe('a file refused as a whole', () => {
	it('names the missing sheet of an unpaired kind', async () => {
		const result = await check(
			edit((sheets) => {
				delete sheets.water_site;
			})
		);
		expect(result.step).toBe('rejected');
		if (result.step !== 'rejected') return;
		expect(result.message).toContain('ไม่มี sheet water_site');
	});

	it.each([
		['water_supply_site', 'water_supply'],
		['water_supply', 'water_supply_site'],
		['drinking_water_site', 'drinking_water'],
		['drinking_water', 'drinking_water_site'],
		['agricultural_produce_site', 'agricultural_produce'],
		['agricultural_produce', 'agricultural_produce_site']
	])('refuses a file with %s but no %s', async (have, lack) => {
		const { [have]: only } = validSheets();
		expect(await check({ [have]: only })).toEqual({
			step: 'rejected',
			message: expect.stringContaining(`ไฟล์มี sheet ${have} แต่ไม่มี sheet ${lack}`)
		});
	});

	it('refuses a file with no sheet pair', async () => {
		const result = await check({ other: { header: ['a'], rows: [['x']] } });
		expect(result).toMatchObject({ step: 'rejected' });
	});

	it('refuses a file that is not .xlsx, by name or by content', async () => {
		const bytes = await workbookBytes(validSheets());
		expect(await checkFile('data.csv', bytes, today)).toMatchObject({ step: 'rejected' });
		expect(await checkFile('data.xlsx', new TextEncoder().encode('a,b\n1,2'), today)).toMatchObject(
			{ step: 'rejected' }
		);
	});

	it('refuses a file over 10 MB', async () => {
		const result = await checkFile('big.xlsx', new Uint8Array(MAX_FILE_BYTES + 1), today);
		expect(result).toEqual({ step: 'rejected', message: 'ไฟล์ใหญ่เกิน 10 MB' });
	});

	it('refuses a missing required column', async () => {
		const result = await check(edit((sheets) => (sheets.water.header[2] = 'value')));
		expect(result.step).toBe('rejected');
		if (result.step !== 'rejected') return;
		expect(result.message).toContain('sheet water ไม่มีคอลัมน์ result');
	});

	it('refuses more than 50,000 data rows', async () => {
		const result = await check(
			edit((sheets) => {
				sheets.water.rows = Array.from({ length: 50_000 }, () => ['W-1', '2026-04-01', 0.01]);
			})
		);
		expect(result.step).toBe('rejected');
	}, 60_000);
});

describe('the blank template', () => {
	it('is refused for holding no data, naming the empty pairs', async () => {
		const result = await checkFile('import-template.xlsx', await buildTemplate(), today);
		expect(result.step).toBe('rejected');
		if (result.step !== 'rejected') return;
		for (const sheet of [
			'village',
			'water_site',
			'water_supply_site',
			'drinking_water_site',
			'aquatic_animal_site',
			'sediment_site',
			'agricultural_produce_site'
		]) {
			expect(result.message).toContain(sheet);
		}
	});

	it('has the guide sheet then the fourteen sheets, headers on row 2 and panes frozen at A3', async () => {
		const workbook = new ExcelJS.Workbook();
		await workbook.xlsx.load((await buildTemplate()) as unknown as ArrayBuffer);
		expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual([
			'อ่านก่อน',
			'village',
			'village_screening',
			'water_site',
			'water',
			'water_supply_site',
			'water_supply',
			'drinking_water_site',
			'drinking_water',
			'aquatic_animal_site',
			'aquatic_animal',
			'sediment_site',
			'sediment',
			'agricultural_produce_site',
			'agricultural_produce'
		]);
		const aquatic = workbook.getWorksheet('aquatic_animal')!;
		expect(aquatic.getRow(2).values).toEqual([
			undefined,
			'site_code',
			'sample_date',
			'species',
			'tissue',
			'arsenic_form',
			'result'
		]);
		expect(aquatic.views[0]).toMatchObject({ state: 'frozen', ySplit: 2 });
		expect(aquatic.actualRowCount).toBe(2);
		const village = workbook.getWorksheet('village')!;
		const fills = (village.getRow(2).values as unknown[]).slice(1).map((_, i) => {
			const fill = village.getRow(2).getCell(i + 1).fill as ExcelJS.FillPattern;
			return fill.fgColor?.argb;
		});
		expect(fills[2]).toBe('FFD9EAD3');
		expect(fills[0]).toBe('FFF4CCCC');
	});

	it.each(['water_supply', 'drinking_water'])(
		'gives the %s sheets the water columns',
		async (kind) => {
			const workbook = new ExcelJS.Workbook();
			await workbook.xlsx.load((await buildTemplate()) as unknown as ArrayBuffer);
			const header = (name: string) => workbook.getWorksheet(name)!.getRow(2).values;
			expect(header(`${kind}_site`)).toEqual(header('water_site'));
			expect(header(kind)).toEqual(header('water'));
		}
	);

	it('gives the produce sheet its group, crop name and arsenic form, with the choices', async () => {
		const workbook = new ExcelJS.Workbook();
		await workbook.xlsx.load((await buildTemplate()) as unknown as ArrayBuffer);
		const produce = workbook.getWorksheet('agricultural_produce')!;
		expect((produce.getRow(2).values as unknown[]).slice(1)).toEqual([
			'site_code',
			'sample_date',
			'produce_group',
			'produce_name',
			'arsenic_form',
			'result'
		]);
		expect(produce.getCell('C3').dataValidation.formulae).toEqual(['"ข้าวขัดสี,ข้าวกล้อง,พืชอื่น"']);
		expect(produce.getCell('E3').dataValidation.formulae).toEqual(['"total,inorganic"']);
	});

	it('explains the three produce groups, their limits and the forms they take', async () => {
		const workbook = new ExcelJS.Workbook();
		await workbook.xlsx.load((await buildTemplate()) as unknown as ArrayBuffer);
		const guide: string[] = [];
		workbook.worksheets[0].eachRow((row) => guide.push(row.getCell(1).text));
		const about = guide.find((text) =>
			text.includes('(agricultural_produce_site, agricultural_produce):')
		);
		for (const words of [
			'ข้าวขัดสี 0.2 mg/kg (inorganic)',
			'ข้าวกล้อง 0.35 mg/kg (inorganic)',
			'พืชอื่น 2 mg/kg (total)',
			'ไม่รับข้าวเปลือก',
			'พืชอื่นรับเฉพาะผล total'
		]) {
			expect(about).toContain(words);
		}
	});

	it('states on its first sheet what belongs in each of the three water types', async () => {
		const workbook = new ExcelJS.Workbook();
		await workbook.xlsx.load((await buildTemplate()) as unknown as ArrayBuffer);
		const guide: string[] = [];
		workbook.worksheets[0].eachRow((row) => guide.push(row.getCell(1).text));
		const about = (kind: string) => guide.find((text) => text.includes(`(${kind}_site, ${kind}):`));
		expect(about('water')).toContain('น้ำที่เก็บจากแหล่งน้ำโดยตรง');
		expect(about('water_supply')).toContain('เฉพาะน้ำที่ผ่านการผลิตแล้ว');
		expect(about('drinking_water')).toContain('น้ำที่จัดไว้ให้ดื่มโดยเฉพาะ');
	});

	it('round-trips: the template filled with valid rows is ready', async () => {
		const workbook = new ExcelJS.Workbook();
		await workbook.xlsx.load((await buildTemplate()) as unknown as ArrayBuffer);
		for (const [name, { rows }] of Object.entries(validSheets())) {
			const sheet = workbook.getWorksheet(name)!;
			rows.forEach((row, i) => (sheet.getRow(3 + i).values = row));
		}
		const bytes = new Uint8Array(await workbook.xlsx.writeBuffer());
		expect((await checkFile('filled.xlsx', bytes, today)).step).toBe('ready');
	});
});

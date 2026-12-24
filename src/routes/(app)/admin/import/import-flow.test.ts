import { isActionFailure } from '@sveltejs/kit';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { appConfig } from '$lib/config';
import { parseYearMonth } from '$lib/domain/dates';
import { auditPage } from '$lib/server/audit-log';
import { db } from '$lib/server/db/client';
import { seedDistrict } from '$lib/server/db/seed';
import { adminLocals, useTestDatabase } from '$lib/server/db/test-database';
import { loadMapData } from '$lib/server/map-data';
import { validSheets, workbookBytes } from '$lib/server/import/test-workbook';
import { judgePlace } from '$lib/status/judge';
import { actions, load } from './+page.server';
import { GET as download } from './[id=integer]/+server';
import { GET as template } from './template/+server';

type ActionEvent = Parameters<typeof actions.check>[0];
type DownloadEvent = Parameters<typeof download>[0];

async function post(action: 'check' | 'import', fileName: string, bytes: Uint8Array) {
	const form = new FormData();
	form.set('file', new File([bytes.slice()], fileName));
	const request = new Request('http://local/admin/import', { method: 'POST', body: form });
	const event = {
		request,
		locals: adminLocals('admin@test.local')
	} as ActionEvent;
	const result = await actions[action](event);
	return isActionFailure(result) ? Object.assign({ status: result.status }, result.data) : result;
}

const pageData = async () => (await load())!;

const database = useTestDatabase();

/** Only `Date` is faked: every time the import stores comes from the app's clock. */
const NOW = new Date('2026-12-09T03:04:05.678Z');

beforeEach(async () => {
	vi.useFakeTimers({ toFake: ['Date'] });
	vi.setSystemTime(NOW);
	await seedDistrict(db());
});

afterEach(() => {
	vi.useRealTimers();
});

describe('import page', () => {
	it('checks, then imports on confirm, then lists and serves the original file', async () => {
		const { village, village_screening } = validSheets();
		const bytes = await workbookBytes({ village, village_screening });
		const fileName = 'ผลตรวจ (รอบ 2).xlsx';

		expect(await post('check', fileName, bytes)).toEqual({
			step: 'ready',
			fileName,
			replaces: [{ kind: 'village', count: { places: 2, results: 3 } }]
		});
		expect((await pageData()).history).toEqual([]);

		expect(await post('import', fileName, bytes)).toEqual({
			step: 'done',
			fileName,
			replaced: ['village']
		});
		const { current, history } = await pageData();
		expect(current.map((k) => k.kind)).toEqual([
			'village',
			'water',
			'water_supply',
			'drinking_water',
			'aquatic_animal',
			'sediment',
			'agricultural_produce'
		]);
		expect(current[0].count).toEqual({ places: 2, results: 3 });
		expect(current[1].importedAt).toBeNull();
		expect(current[0].importedAt).toBe(NOW.toISOString());
		expect(history).toEqual([
			{
				id: 1,
				fileName,
				kinds: ['village'],
				importedBy: 'admin@test.local',
				importedAt: NOW.toISOString()
			}
		]);
		const map = await loadMapData();
		expect(map.villages.map((v) => v.code)).toEqual(['88000001', '88000002']);
		expect(map.sites.length, 'the seeded sampling sites stay').toBeGreaterThan(0);
		expect((await auditPage(1))!.entries).toEqual([
			{
				id: 1,
				actor: 'admin@test.local',
				at: NOW.toISOString(),
				action: 'import',
				fileName,
				kinds: ['village']
			}
		]);

		const response = await download({ params: { id: '1' } } as DownloadEvent);
		expect(new Uint8Array(await response.arrayBuffer())).toEqual(bytes);
		expect(response.headers.get('content-disposition')).toBe(
			`attachment; filename="______ (___ 2).xlsx"; filename*=UTF-8''${encodeURIComponent('ผลตรวจ ')}%28${encodeURIComponent('รอบ 2')}%29.xlsx`
		);
	});

	const waterRows = [
		['99-001', '2026-04-04', 0.002],
		['99-001', '2026-04-04', 0.01],
		['P-2', '2026-03-04', 0.02],
		['P-2', '2026-04-04', 'ตรวจไม่พบ'],
		['P-3', '2026-04-04', 0.0099]
	];
	const waterStatuses = [
		['99-001', 2, 'exceedsLimit'],
		['P-2', 2, 'withinLimit'],
		['P-3', 1, 'withinLimit']
	];

	it.each([
		{ name: 'ระบบประปา', kind: 'water_supply', rows: waterRows, statuses: waterStatuses },
		{ name: 'น้ำดื่ม', kind: 'drinking_water', rows: waterRows, statuses: waterStatuses },
		{
			name: 'ผลิตผลทางการเกษตร',
			kind: 'agricultural_produce',
			rows: [
				['99-001', '2026-04-04', 'ข้าวขัดสี', 'ข้าวหอมมะลิ', 'inorganic', 0.2],
				['99-001', '2026-04-04', 'ข้าวกล้อง', 'ข้าวกล้องหอมนิล', 'total', 0.35],
				['P-2', '2026-04-04', 'พืชอื่น', 'ผักบุ้ง', 'total', 0.25],
				['P-2', '2026-04-04', 'ข้าวขัดสี', 'ข้าวหอมมะลิ', 'total', 0.25],
				['P-3', '2026-04-04', 'ข้าวกล้อง', 'ข้าวกล้องหอมนิล', 'total', 0.25]
			],
			statuses: [
				['99-001', 2, 'exceedsLimit'],
				['P-2', 2, 'needsInorganicTest'],
				['P-3', 1, 'withinLimit']
			]
		}
	] as const)(
		'imports $name alone, and each place reaches the map with its status',
		async ({ kind, rows, statuses: expected }) => {
			const seeded = await loadMapData();
			const { [`${kind}_site`]: list, [kind]: results } = validSheets();
			list.rows = [
				['99-001', 'จุดทดสอบหนึ่ง', 14.7, 100.7],
				['P-2', 'จุดทดสอบสอง', 14.8, 100.8],
				['P-3', 'จุดทดสอบสาม', 14.9, 100.9]
			];
			results.rows = rows.map((row) => [...row]);
			const bytes = await workbookBytes({ [`${kind}_site`]: list, [kind]: results });

			expect(await post('check', 'supply.xlsx', bytes)).toMatchObject({
				step: 'ready',
				replaces: [{ kind, count: { places: 3, results: 5 } }]
			});
			expect(await post('import', 'supply.xlsx', bytes)).toMatchObject({
				step: 'done',
				replaced: [kind]
			});

			const map = await loadMapData();
			const range = { from: parseYearMonth('2024-01'), to: parseYearMonth('2026-12') };
			const statuses = map.sites
				.filter((site) => site.kind === kind)
				.map((site) => [
					site.code,
					site.samples.length,
					judgePlace(site, range, appConfig.thresholds).judgement.status
				]);
			expect(statuses).toEqual(expected);
			const others = (data: typeof map) => data.sites.filter((s) => s.kind !== kind);
			expect(others(map), 'the other sample types stay').toEqual(others(seeded));

			const { current, history } = await pageData();
			expect(current.filter((k) => k.importedAt !== null)).toEqual([
				{ kind, count: { places: 3, results: 5 }, importedAt: NOW.toISOString() }
			]);
			expect(history[0].kinds).toEqual([kind]);
			expect((await auditPage(1))!.entries[0]).toMatchObject({ kinds: [kind] });
		}
	);

	it.each([
		{ sheetCount: 8, added: ['water_supply', 'drinking_water', 'agricultural_produce'] },
		{ sheetCount: 10, added: ['drinking_water', 'agricultural_produce'] },
		{ sheetCount: 12, added: ['agricultural_produce'] }
	])(
		'imports a file of the earlier $sheetCount sheets and leaves $added as it was',
		async ({ sheetCount, added }) => {
			const places = async () =>
				(await loadMapData()).sites.filter((site) => added.includes(site.kind));
			const before = await places();
			const sheets = validSheets();
			for (const kind of added) {
				delete sheets[`${kind}_site`];
				delete sheets[kind];
			}
			expect(Object.keys(sheets)).toHaveLength(sheetCount);

			expect(await post('import', 'old.xlsx', await workbookBytes(sheets))).toMatchObject({
				step: 'done'
			});
			expect(new Set(before.map((site) => site.kind))).toEqual(new Set(added));
			expect(await places()).toEqual(before);
			const { current } = await pageData();
			expect(current.filter((k) => k.importedAt === null).map((k) => k.kind)).toEqual(added);
		}
	);

	it('imports nothing from a file with a bad row, even when asked to import', async () => {
		const sheets = validSheets();
		sheets.water.rows[0][2] = 'สูง';
		const outcome = await post('import', 'bad.xlsx', await workbookBytes(sheets));
		expect(outcome).toMatchObject({
			status: 400,
			step: 'invalid',
			issueCount: 1,
			groups: [{ sheet: 'water', column: 'result', rows: [3] }]
		});
		expect((await pageData()).history).toEqual([]);
		expect((await pageData()).current.every((k) => k.importedAt === null)).toBe(true);
		expect((await auditPage(1))!.total).toBe(0);
	});

	it('says nothing changed when saving fails, and nothing did', async () => {
		const before = { page: await pageData(), map: await loadMapData() };
		await database.refuseAuditInserts();
		const { village, village_screening } = validSheets();
		const outcome = await post(
			'import',
			'a.xlsx',
			await workbookBytes({ village, village_screening })
		);
		expect(outcome).toMatchObject({ status: 400, step: 'failed', fileName: 'a.xlsx' });
		expect({ page: await pageData(), map: await loadMapData() }).toEqual(before);
		expect((await auditPage(1))!.total).toBe(0);
	});

	it('rejects a request with no file', async () => {
		const request = new Request('http://local/admin/import', {
			method: 'POST',
			body: new FormData()
		});
		const result = await actions.check({ request } as ActionEvent);
		expect(isActionFailure(result) && result.data).toMatchObject({
			step: 'rejected',
			fileName: ''
		});
	});

	it('answers 404 for an unknown import id', async () => {
		const unknown = async () => download({ params: { id: '7' } } as DownloadEvent);
		await expect(unknown()).rejects.toMatchObject({
			status: 404
		});
	});

	it('serves the blank template as import-template.xlsx', async () => {
		const response = await template({} as Parameters<typeof template>[0]);
		expect(response.headers.get('content-disposition')).toContain('import-template.xlsx');
		expect((await response.arrayBuffer()).byteLength).toBeGreaterThan(0);
	});
});

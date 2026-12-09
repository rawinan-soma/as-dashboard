import { beforeEach, describe, expect, it } from 'vitest';
import {
	currentData,
	currentKinds,
	importHistory,
	replaceKinds,
	resetStore,
	storedImport
} from './data-store';
import { loadMapData } from './map-data';
import type { KindData } from './rows';

const water: KindData<'water'> = {
	places: [{ medium: 'water', siteCode: 'W-1', siteName: 'บ่อทดสอบ', lat: 14.3, lon: 100.3 }],
	results: [
		{
			medium: 'water',
			siteCode: 'W-1',
			sampleDate: '2026-04-01',
			result: 0.012,
			belowDetection: false,
			species: null,
			tissue: null,
			arsenicForm: null
		}
	]
};

const replacement = (fileName = 'water.xlsx') => ({
	fileName,
	content: new Uint8Array([1, 2, 3]),
	data: { water },
	importedBy: 'admin@test.local',
	now: new Date('2026-12-09T03:00:00Z')
});

beforeEach(resetStore);

describe('data store', () => {
	it('starts as the fixture with no imports', async () => {
		expect((await currentKinds()).map((k) => [k.kind, k.importedAt])).toEqual([
			['village', null],
			['water', null],
			['aquatic_animal', null],
			['sediment', null]
		]);
		expect(await importHistory()).toEqual([]);
	});

	it('replaces only the kinds given, keeps the rest, and appends the import', async () => {
		const before = await currentData();
		await replaceKinds(replacement('first.xlsx'));
		const record = await replaceKinds(replacement('second.xlsx'));

		expect((await currentData()).water).toEqual(water);
		expect((await currentData()).village).toBe(before.village);
		expect((await currentData()).sediment).toBe(before.sediment);
		expect((await currentKinds()).find((k) => k.kind === 'water')).toEqual({
			kind: 'water',
			count: { places: 1, results: 1 },
			importedAt: '2026-12-09T03:00:00.000Z'
		});
		expect((await currentKinds()).find((k) => k.kind === 'village')?.importedAt).toBeNull();
		expect(record).toEqual({
			id: 2,
			fileName: 'second.xlsx',
			kinds: ['water'],
			importedBy: 'admin@test.local',
			importedAt: '2026-12-09T03:00:00.000Z'
		});
		expect((await importHistory()).map((r) => r.fileName)).toEqual(['second.xlsx', 'first.xlsx']);
		expect((await storedImport(1))?.content).toEqual(new Uint8Array([1, 2, 3]));
	});

	it('changes nothing when a step inside the replacement throws', async () => {
		const data = await currentData();
		const kinds = await currentKinds();
		await expect(
			replaceKinds({
				...replacement(),
				audit: () => Promise.reject(new Error('audit write failed'))
			})
		).rejects.toThrow('audit write failed');
		expect(await currentData()).toBe(data);
		expect(await currentKinds()).toEqual(kinds);
		expect(await importHistory()).toEqual([]);
	});

	it('feeds the map, which shows imported places', async () => {
		await replaceKinds(replacement());
		const sites = (await loadMapData()).sites.filter((s) => s.kind === 'water');
		expect(sites.map((s) => s.code)).toEqual(['W-1']);
	});

	it('keeps both imports when they overlap', async () => {
		const village = (await currentData()).village;
		const records = await Promise.all([
			replaceKinds(replacement('first.xlsx')),
			replaceKinds({ ...replacement('second.xlsx'), data: { village } })
		]);
		expect(records.map((r) => [r.id, r.fileName])).toEqual([
			[1, 'first.xlsx'],
			[2, 'second.xlsx']
		]);
		expect((await currentData()).water).toEqual(water);
		expect((await currentKinds()).filter((k) => k.importedAt).map((k) => k.kind)).toEqual([
			'village',
			'water'
		]);
	});
});

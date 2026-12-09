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
	it('starts as the fixture with no imports', () => {
		expect(currentKinds().map((k) => [k.kind, k.importedAt])).toEqual([
			['village', null],
			['water', null],
			['aquatic_animal', null],
			['sediment', null]
		]);
		expect(importHistory()).toEqual([]);
	});

	it('replaces only the kinds given, keeps the rest, and appends the import', () => {
		const before = currentData();
		replaceKinds(replacement('first.xlsx'));
		const record = replaceKinds(replacement('second.xlsx'));

		expect(currentData().water).toEqual(water);
		expect(currentData().village).toBe(before.village);
		expect(currentData().sediment).toBe(before.sediment);
		expect(currentKinds().find((k) => k.kind === 'water')).toEqual({
			kind: 'water',
			count: { places: 1, results: 1 },
			importedAt: '2026-12-09T03:00:00.000Z'
		});
		expect(currentKinds().find((k) => k.kind === 'village')?.importedAt).toBeNull();
		expect(record).toEqual({
			id: 2,
			fileName: 'second.xlsx',
			kinds: ['water'],
			importedBy: 'admin@test.local',
			importedAt: '2026-12-09T03:00:00.000Z'
		});
		expect(importHistory().map((r) => r.fileName)).toEqual(['second.xlsx', 'first.xlsx']);
		expect(storedImport(1)?.content).toEqual(new Uint8Array([1, 2, 3]));
	});

	it('changes nothing when a step inside the replacement throws', () => {
		const data = currentData();
		const kinds = currentKinds();
		expect(() =>
			replaceKinds({
				...replacement(),
				audit: () => {
					throw new Error('audit write failed');
				}
			})
		).toThrow('audit write failed');
		expect(currentData()).toBe(data);
		expect(currentKinds()).toEqual(kinds);
		expect(importHistory()).toEqual([]);
	});

	it('feeds the map, which shows imported places', () => {
		replaceKinds(replacement());
		const sites = loadMapData().sites.filter((s) => s.kind === 'water');
		expect(sites.map((s) => s.code)).toEqual(['W-1']);
	});
});

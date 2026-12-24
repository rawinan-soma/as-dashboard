import { describe, expect, it } from 'vitest';
import type { SampleMedium } from '$lib/domain/model';
import { auditPage } from './audit-log';
import {
	currentData,
	currentKinds,
	importHistory,
	replaceKinds,
	storedImport,
	type Replacement
} from './data-store';
import { db } from './db/client';
import { district, seedDistrict } from './db/seed';
import { useTestDatabase } from './db/test-database';
import { loadMapData } from './map-data';
import type { KindData } from './rows';

const database = useTestDatabase();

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
			arsenicForm: null,
			produceGroup: null,
			produceName: null
		}
	]
};

const ADMIN = { actor: 'admin@test.local', now: new Date('2026-12-09T03:00:00Z') };

const replacement = (fileName = 'water.xlsx'): Replacement => ({
	fileName,
	content: new TextEncoder().encode(fileName),
	data: { water }
});

/** Everything an import may change: the data, the stored files and the audit log. */
const everything = async () => ({
	data: await currentData(),
	kinds: await currentKinds(),
	history: await importHistory(),
	files: await Promise.all((await importHistory()).map((r) => storedImport(r.id))),
	audit: await auditPage(1)
});

describe('data store on PostgreSQL', () => {
	it('holds nothing on a fresh database, and the map is empty', async () => {
		expect(await currentKinds()).toEqual(
			[
				'village',
				'water',
				'water_supply',
				'drinking_water',
				'aquatic_animal',
				'sediment',
				'agricultural_produce'
			].map((kind) => ({
				kind,
				count: { places: 0, results: 0 },
				importedAt: null
			}))
		);
		expect(await importHistory()).toEqual([]);
		expect(await loadMapData()).toEqual({ villages: [], sites: [] });
	});

	it('replaces only the kinds given, keeps the rest, and stores each file', async () => {
		await seedDistrict(db());
		await replaceKinds(ADMIN, replacement('first.xlsx'));
		const record = await replaceKinds(ADMIN, replacement('second.xlsx'));

		expect((await currentData()).water).toEqual(water);
		expect((await currentData()).village).toEqual(district.village);
		expect((await currentData()).sediment).toEqual(district.sediment);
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
		expect((await storedImport(1))?.content).toEqual(new TextEncoder().encode('first.xlsx'));
		expect((await auditPage(1))!.entries.map((e) => [e.action, e.actor, e.at])).toEqual([
			['import', 'admin@test.local', '2026-12-09T03:00:00.000Z'],
			['import', 'admin@test.local', '2026-12-09T03:00:00.000Z']
		]);
	});

	it.each([
		['water', 'water_supply'],
		['water_supply', 'water'],
		['water', 'drinking_water'],
		['drinking_water', 'water'],
		['water_supply', 'drinking_water'],
		['drinking_water', 'water_supply']
	] as const)(
		'replacing %s leaves %s as it was when both use one site code',
		async (kind, other) => {
			const oneSite = (medium: SampleMedium, result: number): KindData<SampleMedium> => ({
				places: [{ ...water.places[0], medium }],
				results: [{ ...water.results[0], medium, result }]
			});
			const before = { [kind]: oneSite(kind, 0.001), [other]: oneSite(other, 0.02) };
			await replaceKinds(ADMIN, { ...replacement('both.xlsx'), data: before });

			const next = oneSite(kind, 0.03);
			await replaceKinds(ADMIN, { ...replacement('one.xlsx'), data: { [kind]: next } });

			expect(await currentData()).toMatchObject({ [kind]: next, [other]: before[other] });
		}
	);

	it('keeps the produce group, crop name and arsenic form of each produce sample', async () => {
		const produce = district.agricultural_produce;
		await replaceKinds(ADMIN, { ...replacement(), data: { agricultural_produce: produce } });
		expect((await currentData()).agricultural_produce).toEqual(produce);
	});

	it('changes nothing when a row inside the transaction breaks a constraint', async () => {
		await seedDistrict(db());
		await replaceKinds(ADMIN, replacement('first.xlsx'));
		const before = await everything();

		const village = structuredClone(district.village);
		village.results[0].highCount = village.results[0].testedCount + 1;
		await expect(
			replaceKinds(ADMIN, { ...replacement('bad.xlsx'), data: { water, village } })
		).rejects.toThrow();

		expect(await everything()).toEqual(before);
	});

	it('rolls the import back when its audit insert fails', async () => {
		await seedDistrict(db());
		const before = await everything();
		await database.refuseAuditInserts();

		await expect(replaceKinds(ADMIN, replacement())).rejects.toThrow();
		expect(await everything()).toEqual(before);
	});

	it('runs two concurrent imports of the same sites one after the other', async () => {
		const records = await Promise.all([
			replaceKinds(ADMIN, replacement('first.xlsx')),
			replaceKinds(ADMIN, replacement('second.xlsx'))
		]);
		expect(records.map((r) => r.fileName).sort()).toEqual(['first.xlsx', 'second.xlsx']);
		expect((await currentData()).water).toEqual(water);
		expect((await importHistory()).map((r) => r.id)).toEqual([2, 1]);
		expect((await auditPage(1))!.total).toBe(2);
	});

	it('refuses an import with no kind before it touches the database', async () => {
		await expect(replaceKinds(ADMIN, { ...replacement(), data: {} })).rejects.toThrow(
			'at least one kind'
		);
		expect(await importHistory()).toEqual([]);
	});

	it('answers no stored file for an id that is not a whole number', async () => {
		expect(await storedImport(1.5)).toBeUndefined();
		expect(await storedImport(Number.MAX_SAFE_INTEGER + 1)).toBeUndefined();
	});
});

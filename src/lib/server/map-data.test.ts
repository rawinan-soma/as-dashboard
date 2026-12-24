import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { beforeEach, describe, expect, it } from 'vitest';
import { appConfig } from '$lib/config';
import { parseYearMonth } from '$lib/domain/dates';
import {
	SAMPLE_MEDIA,
	type EnvironmentalSample,
	type MapData,
	type MonthRange,
	type Place
} from '$lib/domain/model';
import { judgePlace, reachesSedimentNoteLevel } from '$lib/status/judge';
import { currentData } from './data-store';
import { useTestDatabase } from './db/test-database';
import { loadMapData } from './map-data';

const database = useTestDatabase();

/** Runs the real `pnpm db:seed` command against this test's database. */
const seed = () =>
	promisify(execFile)(process.execPath, ['src/lib/server/db/cli/seed.ts'], {
		env: { ...process.env, DATABASE_URL: database.appUrl() }
	});

let data: MapData;
let places: Place[];
beforeEach(async () => {
	await seed();
	data = await loadMapData();
	places = [...data.villages, ...data.sites];
});
const range = (from: string, to: string): MonthRange => ({
	from: parseYearMonth(from),
	to: parseYearMonth(to)
});
const statusesIn = (r: MonthRange) =>
	new Set(places.map((p) => judgePlace(p, r, appConfig.thresholds).judgement.status));

describe('map data loader', () => {
	it('drops a site that has no sample at all (OQ-17)', async () => {
		expect(data.sites.some((s) => s.kind === 'sediment' && s.code === '99-009')).toBe(false);
		expect(data.sites.every((s) => s.samples.length > 0)).toBe(true);
	});

	it.each([
		['species', 'aquatic_animal'],
		['tissue', 'aquatic_animal'],
		['produceGroup', 'agricultural_produce'],
		['produceName', 'agricultural_produce']
	])('keeps %s on %s samples only', async (field, kind) => {
		for (const site of data.sites) {
			for (const sample of site.samples) expect(field in sample).toBe(site.kind === kind);
		}
	});

	it('shows the made-up district the dev seed loads', async () => {
		expect(data.villages).toHaveLength(15);
		expect(data.villages.every((v) => /^99\d{6}$/.test(v.code))).toBe(true);
		expect(new Set(data.sites.map((s) => s.kind))).toEqual(
			new Set([
				'water',
				'water_supply',
				'drinking_water',
				'aquatic_animal',
				'sediment',
				'agricultural_produce'
			])
		);
	});

	it.each(SAMPLE_MEDIA)('shows every %s site that has a stored result', async (medium) => {
		const stored = new Set((await currentData())[medium].results.map((row) => row.siteCode));
		const shown = data.sites.filter((s) => s.kind === medium).map((s) => s.code);
		expect(stored.size).toBeGreaterThan(0);
		expect(new Set(shown)).toEqual(stored);
	});

	it('seeds again over earlier data, leaving the same district', async () => {
		await seed();
		expect(await loadMapData()).toEqual(data);
	});
});

describe('fixture coverage', () => {
	it('covers every status across the full range and a 2025-onward range', async () => {
		const seen = new Set([
			...statusesIn(range('2024-01', '2026-12')),
			...statusesIn(range('2025-01', '2026-12'))
		]);
		expect([...seen].sort()).toEqual(
			[
				'detected',
				'exceedsLimit',
				'needsInorganicTest',
				'no_samples_in_range',
				'not_detected',
				'not_screened',
				'withinLimit'
			].sort()
		);
	});

	it.each([
		['water_supply', ['exceedsLimit', 'withinLimit', 'no_samples_in_range']],
		['drinking_water', ['exceedsLimit', 'withinLimit', 'no_samples_in_range']],
		[
			'agricultural_produce',
			['exceedsLimit', 'needsInorganicTest', 'withinLimit', 'no_samples_in_range']
		]
	])('shows %s in every status it can have', (kind, all) => {
		const statuses = [range('2024-01', '2026-12'), range('2025-01', '2026-12')].flatMap((r) =>
			data.sites
				.filter((s) => s.kind === kind)
				.map((s) => judgePlace(s, r, appConfig.thresholds).judgement.status)
		);
		expect(new Set(statuses)).toEqual(new Set(all));
	});

	it('has a below-detection result and a sediment result at the 33 mg/kg note level', async () => {
		const samples = data.sites.flatMap((s): EnvironmentalSample[] => [...s.samples]);
		expect(samples.some((s) => s.result.type === 'belowDetection')).toBe(true);
		const sediment = data.sites
			.filter((s) => s.kind === 'sediment')
			.flatMap((s): EnvironmentalSample[] => [...s.samples]);
		expect(sediment.some((s) => reachesSedimentNoteLevel(s, appConfig.thresholds))).toBe(true);
	});

	it('has a months-long gap with no result of any kind', async () => {
		expect(statusesIn(range('2025-04', '2025-05'))).toEqual(
			new Set(['not_screened', 'no_samples_in_range'])
		);
	});
});

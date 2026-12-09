import { describe, expect, it } from 'vitest';
import { appConfig } from '$lib/config';
import { parseYearMonth } from '$lib/domain/dates';
import type { EnvironmentalSample, MonthRange } from '$lib/domain/model';
import { judgePlace, reachesSedimentNoteLevel } from '$lib/status/judge';
import { loadMapData } from './map-data';

const data = await loadMapData();
const places = [...data.villages, ...data.sites];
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

	it('keeps aquatic-only fields on aquatic samples only', async () => {
		for (const site of data.sites) {
			for (const sample of site.samples) {
				expect('species' in sample).toBe(site.kind === 'aquatic_animal');
			}
		}
	});

	it('serves made-up data from the fixture', async () => {
		expect(data.source).toBe('fixture');
		expect(data.villages.every((v) => /^99\d{6}$/.test(v.code))).toBe(true);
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

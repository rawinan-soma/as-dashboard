import { describe, expect, it } from 'vitest';
import { appConfig, type Thresholds } from '$lib/config';
import { parseIsoDate, parseYearMonth } from '$lib/domain/dates';
import type {
	AgriculturalProduceSample,
	AquaticAnimalSample,
	MonthRange,
	PlainSample,
	SamplingSite,
	Village
} from '$lib/domain/model';
import {
	judgePlace,
	judgeSample,
	judgeSite,
	judgeVillage,
	orderWorstFirst,
	reachesSedimentNoteLevel
} from './judge';

const t = appConfig.thresholds;
const range = (from: string, to: string): MonthRange => ({
	from: parseYearMonth(from),
	to: parseYearMonth(to)
});
const ALL = range('2024-01', '2026-12');

const value = (date: string, v: number): PlainSample => ({
	date: parseIsoDate(date),
	result: { type: 'value', value: v }
});
const notDetected = (date: string): PlainSample => ({
	date: parseIsoDate(date),
	result: { type: 'belowDetection' }
});
const fish = (
	date: string,
	v: number,
	arsenicForm: 'total' | 'inorganic'
): AquaticAnimalSample => ({
	date: parseIsoDate(date),
	result: { type: 'value', value: v },
	species: 'ปลานิล',
	tissue: 'เนื้อ',
	arsenicForm
});

const rice = (
	date: string,
	v: number | null,
	produceGroup: 'polished_rice' | 'husked_rice',
	arsenicForm: 'total' | 'inorganic'
): AgriculturalProduceSample => ({
	date: parseIsoDate(date),
	result: v === null ? { type: 'belowDetection' } : { type: 'value', value: v },
	produceName: 'ข้าวทดสอบ',
	produceGroup,
	arsenicForm
});
const crop = (date: string, v: number | null): AgriculturalProduceSample => ({
	date: parseIsoDate(date),
	result: v === null ? { type: 'belowDetection' } : { type: 'value', value: v },
	produceName: 'ผักทดสอบ',
	produceGroup: 'other_crop',
	arsenicForm: 'total'
});

const water = (code: string, ...samples: [PlainSample, ...PlainSample[]]): SamplingSite => ({
	kind: 'water',
	code,
	name: `น้ำ ${code}`,
	lat: 15,
	lon: 100,
	samples
});
const village = (code: string, ...s: [string, number, number][]): Village => ({
	kind: 'village',
	code,
	name: `บ้าน ${code}`,
	subdistrict: 'ต',
	district: 'อ',
	province: 'จ',
	lat: 15,
	lon: 100,
	screenings: s.map(([date, testedCount, highCount]) => ({
		date: parseIsoDate(date),
		testedCount,
		highCount
	}))
});

describe('judgeSample (FR-15)', () => {
	it('counts a water value equal to the limit as exceeding', () => {
		expect(judgeSample('water', value('2025-01-01', 0.01), t)).toBe('exceedsLimit');
		expect(judgeSample('water', value('2025-01-01', 0.0099), t)).toBe('withinLimit');
	});

	it('counts a ระบบประปา value equal to the limit as exceeding, by its own threshold', () => {
		expect(judgeSample('water_supply', value('2025-01-01', 0.01), t)).toBe('exceedsLimit');
		expect(judgeSample('water_supply', value('2025-01-01', 0.0099), t)).toBe('withinLimit');
		const lowerWater: Thresholds = { ...t, water: { ...t.water, limit: 0.005 } };
		expect(judgeSample('water_supply', value('2025-01-01', 0.007), lowerWater)).toBe('withinLimit');
		const lowerSupply: Thresholds = { ...t, water_supply: { ...t.water_supply, limit: 0.005 } };
		expect(judgeSample('water_supply', value('2025-01-01', 0.007), lowerSupply)).toBe(
			'exceedsLimit'
		);
	});

	it('counts a น้ำดื่ม value equal to the limit as exceeding, by its own threshold', () => {
		expect(judgeSample('drinking_water', value('2025-01-01', 0.01), t)).toBe('exceedsLimit');
		expect(judgeSample('drinking_water', value('2025-01-01', 0.0099), t)).toBe('withinLimit');
		const lowerOthers: Thresholds = {
			...t,
			water: { ...t.water, limit: 0.005 },
			water_supply: { ...t.water_supply, limit: 0.005 }
		};
		expect(judgeSample('drinking_water', value('2025-01-01', 0.007), lowerOthers)).toBe(
			'withinLimit'
		);
		const lower: Thresholds = { ...t, drinking_water: { ...t.drinking_water, limit: 0.005 } };
		expect(judgeSample('drinking_water', value('2025-01-01', 0.007), lower)).toBe('exceedsLimit');
	});

	it('counts sediment at exactly 10 mg/kg as exceeding', () => {
		expect(judgeSample('sediment', value('2025-01-01', 10), t)).toBe('exceedsLimit');
		expect(judgeSample('sediment', value('2025-01-01', 9.99), t)).toBe('withinLimit');
	});

	it('judges a below-detection result as within the limit', () => {
		expect(judgeSample('water', notDetected('2025-01-01'), t)).toBe('withinLimit');
		expect(judgeSample('water_supply', notDetected('2025-01-01'), t)).toBe('withinLimit');
		expect(judgeSample('drinking_water', notDetected('2025-01-01'), t)).toBe('withinLimit');
		expect(judgeSample('sediment', notDetected('2025-01-01'), t)).toBe('withinLimit');
		const fishNd: AquaticAnimalSample = {
			...fish('2025-01-01', 0, 'total'),
			result: { type: 'belowDetection' }
		};
		expect(judgeSample('aquatic_animal', fishNd, t)).toBe('withinLimit');
	});

	it('needs an inorganic test when total arsenic in an aquatic animal reaches 2 mg/kg', () => {
		expect(judgeSample('aquatic_animal', fish('2025-01-01', 2, 'total'), t)).toBe(
			'needsInorganicTest'
		);
		expect(judgeSample('aquatic_animal', fish('2025-01-01', 1.99, 'total'), t)).toBe('withinLimit');
	});

	it('exceeds when inorganic arsenic in an aquatic animal reaches 2 mg/kg', () => {
		expect(judgeSample('aquatic_animal', fish('2025-01-01', 2, 'inorganic'), t)).toBe(
			'exceedsLimit'
		);
		expect(judgeSample('aquatic_animal', fish('2025-01-01', 1.99, 'inorganic'), t)).toBe(
			'withinLimit'
		);
	});

	it.each([
		['polished_rice', 0.2, 0.199],
		['husked_rice', 0.35, 0.349]
	] as const)('judges %s at %d mg/kg and just below it, by arsenic form', (group, at, below) => {
		const judge = (v: number | null, form: 'total' | 'inorganic') =>
			judgeSample('agricultural_produce', rice('2025-01-01', v, group, form), t);
		expect(judge(at, 'inorganic')).toBe('exceedsLimit');
		expect(judge(below, 'inorganic')).toBe('withinLimit');
		expect(judge(null, 'inorganic')).toBe('withinLimit');
		expect(judge(at, 'total')).toBe('needsInorganicTest');
		expect(judge(below, 'total')).toBe('withinLimit');
		expect(judge(null, 'total')).toBe('withinLimit');
	});

	it('judges another crop by its total result alone, at 2 mg/kg and just below it', () => {
		const judge = (v: number | null) =>
			judgeSample('agricultural_produce', crop('2025-01-01', v), t);
		expect(judge(2)).toBe('exceedsLimit');
		expect(judge(1.999)).toBe('withinLimit');
		expect(judge(null)).toBe('withinLimit');
	});

	it('judges one total result of 0.25 mg/kg by the limit of its own produce group', () => {
		const samples = [
			rice('2025-01-01', 0.25, 'polished_rice', 'total'),
			rice('2025-01-01', 0.25, 'husked_rice', 'total'),
			crop('2025-01-01', 0.25)
		];
		expect(samples.map((s) => judgeSample('agricultural_produce', s, t))).toEqual([
			'needsInorganicTest',
			'withinLimit',
			'withinLimit'
		]);
	});

	it('follows the configured threshold, not a hard-coded one (NFR-12)', () => {
		const stricter: Thresholds = { ...t, water: { ...t.water, limit: 0.005 } };
		const sample = value('2025-01-01', 0.007);
		expect(judgeSample('water', sample, t)).toBe('withinLimit');
		expect(judgeSample('water', sample, stricter)).toBe('exceedsLimit');
	});
});

describe('sediment 33 mg/kg note (OQ-06)', () => {
	it('marks results at or above 33 and leaves the status as exceeding', () => {
		expect(reachesSedimentNoteLevel(value('2025-01-01', 33), t)).toBe(true);
		expect(reachesSedimentNoteLevel(value('2025-01-01', 32.9), t)).toBe(false);
		expect(reachesSedimentNoteLevel(notDetected('2025-01-01'), t)).toBe(false);
		expect(judgeSample('sediment', value('2025-01-01', 48), t)).toBe('exceedsLimit');
	});
});

describe('judgeSite (FR-16)', () => {
	it('uses only the latest collection date in the range', () => {
		const site = water('W1', value('2024-03-01', 0.05), value('2025-06-10', 0.004));
		expect(judgeSite(site, ALL, t)).toMatchObject({
			status: 'withinLimit',
			latestDate: '2025-06-10'
		});
	});

	it('ignores results outside the range, even newer ones', () => {
		const site = water('W1', value('2024-03-01', 0.05), value('2025-06-10', 0.004));
		expect(judgeSite(site, range('2024-01', '2024-12'), t)).toMatchObject({
			status: 'exceedsLimit',
			latestDate: '2024-03-01'
		});
	});

	it('takes the worst sample of the latest date', () => {
		const site = water(
			'W1',
			value('2025-06-10', 0.004),
			value('2025-06-10', 0.02),
			notDetected('2025-06-10')
		);
		const j = judgeSite(site, ALL, t);
		expect(j.status).toBe('exceedsLimit');
		expect('latestSamples' in j && j.latestSamples).toHaveLength(3);
	});

	it('is within the limit when every sample of the latest date is below detection', () => {
		expect(judgeSite(water('W1', notDetected('2025-06-10')), ALL, t).status).toBe('withinLimit');
	});

	it('needs an inorganic test on a mixed day of total ≥ 2 and inorganic < 2', () => {
		const site: SamplingSite = {
			kind: 'aquatic_animal',
			code: 'A1',
			name: 'ปลา',
			lat: 15,
			lon: 100,
			samples: [fish('2025-06-10', 3.1, 'total'), fish('2025-06-10', 0.8, 'inorganic')]
		};
		expect(judgeSite(site, ALL, t).status).toBe('needsInorganicTest');
	});

	it.each([
		{
			worst: 'exceedsLimit',
			latest: [crop('2025-06-10', 2.1), rice('2025-06-10', 0.25, 'polished_rice', 'total')]
		},
		{
			worst: 'needsInorganicTest',
			latest: [crop('2025-06-10', 1.9), rice('2025-06-10', 0.4, 'husked_rice', 'total')]
		},
		{
			worst: 'withinLimit',
			latest: [crop('2025-06-10', 1.9), rice('2025-06-10', 0.3, 'husked_rice', 'inorganic')]
		}
	])(
		'takes the worst status, $worst, among the produce groups of the latest date',
		({ worst, latest }) => {
			const older = rice('2025-01-10', 0.9, 'polished_rice', 'inorganic');
			const site = { kind: 'agricultural_produce' as const, samples: [older, ...latest] };
			expect(judgeSite(site, ALL, t)).toMatchObject({ status: worst, latestDate: '2025-06-10' });
		}
	);

	it('has no samples in range when every sample falls outside it', () => {
		const site = water('W1', value('2024-03-01', 0.05));
		expect(judgeSite(site, range('2025-01', '2025-12'), t)).toEqual({
			status: 'no_samples_in_range'
		});
	});

	it('includes the whole first and last month of the range', () => {
		const site = water('W1', value('2025-01-01', 0.05), value('2025-03-31', 0.002));
		expect(judgeSite(site, range('2025-01', '2025-01'), t).status).toBe('exceedsLimit');
		expect(judgeSite(site, range('2025-03', '2025-03'), t).status).toBe('withinLimit');
	});
});

describe('judgeVillage (FR-14)', () => {
	it('is detected when the latest screening in range has anyone at 100 mcg/L or more', () => {
		expect(judgeVillage(village('99000001', ['2025-02-01', 40, 1]), ALL).status).toBe('detected');
	});

	it('is not detected when the latest screening has nobody at that level, despite older detections', () => {
		const v = village('99000001', ['2024-02-01', 40, 6], ['2025-02-01', 38, 0]);
		expect(judgeVillage(v, ALL)).toMatchObject({
			status: 'not_detected',
			latestDate: '2025-02-01'
		});
	});

	it('is not screened when no screening falls in the range', () => {
		const v = village('99000001', ['2024-02-01', 40, 6]);
		expect(judgeVillage(v, range('2025-01', '2026-12'))).toEqual({ status: 'not_screened' });
		expect(judgeVillage(village('99000002'), ALL)).toEqual({ status: 'not_screened' });
	});
});

describe('orderWorstFirst (FR-19, OQ-25)', () => {
	it('orders sites worst first, then by newest latest date', () => {
		const sites = [
			water('ok-old', value('2024-05-01', 0.001)),
			water('high-old', value('2024-05-01', 0.03)),
			water('ok-new', value('2026-05-01', 0.001)),
			water('high-new', value('2026-05-01', 0.03)),
			water('none', value('2023-05-01', 0.03))
		];
		const ordered = orderWorstFirst(sites.map((s) => judgePlace(s, ALL, t)));
		expect(ordered.map((j) => j.place.code)).toEqual([
			'high-new',
			'high-old',
			'ok-new',
			'ok-old',
			'none'
		]);
	});

	it('orders aquatic statuses exceeding, needs inorganic test, within limit', () => {
		const aq = (code: string, v: number, form: 'total' | 'inorganic'): SamplingSite => ({
			kind: 'aquatic_animal',
			code,
			name: code,
			lat: 15,
			lon: 100,
			samples: [fish('2025-01-01', v, form)]
		});
		const ordered = orderWorstFirst(
			[aq('within', 1, 'total'), aq('needs', 3, 'total'), aq('exceeds', 3, 'inorganic')].map((s) =>
				judgePlace(s, ALL, t)
			)
		);
		expect(ordered.map((j) => j.judgement.status)).toEqual([
			'exceedsLimit',
			'needsInorganicTest',
			'withinLimit'
		]);
	});

	it('orders villages detected, not detected, not screened', () => {
		const villages = [
			village('99000003'),
			village('99000002', ['2025-01-01', 10, 0]),
			village('99000001', ['2025-01-01', 10, 2])
		];
		const ordered = orderWorstFirst(villages.map((v) => judgePlace(v, ALL, t)));
		expect(ordered.map((j) => j.judgement.status)).toEqual([
			'detected',
			'not_detected',
			'not_screened'
		]);
	});
});

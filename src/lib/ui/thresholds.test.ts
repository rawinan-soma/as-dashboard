import { describe, expect, it } from 'vitest';
import { appConfig } from '$lib/config';
import { parseIsoDate } from '$lib/domain/dates';
import type { SamplingSite } from '$lib/domain/model';
import { limitLabels, siteLimits, thresholdText } from './thresholds';

const t = appConfig.thresholds;

describe('threshold text of ผลิตผลทางการเกษตร', () => {
	it('gives the limit and arsenic form of all three groups, and the announcement', () => {
		const { rule, source } = thresholdText('agricultural_produce', t);
		expect(rule).toContain('ข้าวขัดสี inorganic ≥ 0.2 mg/kg');
		expect(rule).toContain('ข้าวกล้อง inorganic ≥ 0.35 mg/kg');
		expect(rule).toContain('พืชอื่น total ≥ 2 mg/kg');
		expect(source).toContain('ฉบับที่ 414');
	});
});

describe('the limits a history chart draws', () => {
	const place = { code: 'X-1', name: 'จุดทดสอบ', lat: 15, lon: 101 };
	const measured = {
		date: parseIsoDate('2026-04-06'),
		result: { type: 'value', value: 0.25 }
	} as const;

	it('has one line per produce group the site holds, lowest first', () => {
		const rice = { ...measured, produceName: 'ข้าว', produceGroup: 'polished_rice' } as const;
		const site: SamplingSite = {
			...place,
			kind: 'agricultural_produce',
			samples: [
				{ ...measured, produceName: 'ผัก', produceGroup: 'other_crop', arsenicForm: 'total' },
				{ ...rice, arsenicForm: 'total' },
				{ ...rice, arsenicForm: 'inorganic' }
			]
		};
		expect(siteLimits(site, t)).toEqual([
			{ limit: 0.2, label: 'ข้าวขัดสี 0.2' },
			{ limit: 2, label: 'พืชอื่น 2' }
		]);
	});

	it('has the one limit of every other type', () => {
		const site: SamplingSite = { ...place, kind: 'water', samples: [measured] };
		expect(siteLimits(site, t)).toEqual([{ limit: 0.01, label: '0.01' }]);
	});

	it('names lines with no room for text between them in one label above the upper one', () => {
		const lines = [
			{ y: 124, label: 'ข้าวขัดสี 0.2' },
			{ y: 117, label: 'ข้าวกล้อง 0.35' },
			{ y: 38, label: 'พืชอื่น 2' }
		];
		expect(limitLabels(lines, 16)).toEqual([
			{ y: 117, text: 'เกณฑ์ ข้าวขัดสี 0.2 · ข้าวกล้อง 0.35' },
			{ y: 38, text: 'เกณฑ์ พืชอื่น 2' }
		]);
	});

	it('labels each line apart where text fits between them', () => {
		const lines = [
			{ y: 74, label: 'ข้าวขัดสี 0.2' },
			{ y: 29, label: 'ข้าวกล้อง 0.35' }
		];
		expect(limitLabels(lines, 16)).toEqual([
			{ y: 74, text: 'เกณฑ์ ข้าวขัดสี 0.2' },
			{ y: 29, text: 'เกณฑ์ ข้าวกล้อง 0.35' }
		]);
	});
});

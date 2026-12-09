import { describe, expect, it } from 'vitest';
import {
	formatThaiDate,
	formatThaiDateTime,
	formatThaiMonth,
	monthsBetween,
	parseIsoDate,
	parseYearMonth
} from './dates';

describe('Thai date formatting (NFR-16)', () => {
	it('shows a UTC timestamp in Bangkok time with a Buddhist-era year', () => {
		expect(formatThaiDateTime(new Date('2026-12-08T17:30Z'))).toBe('9 ธ.ค. 2569 00:30');
	});

	it('shows a sample date as written, in the Buddhist era', () => {
		expect(formatThaiDate(parseIsoDate('2024-01-05'))).toBe('5 ม.ค. 2567');
		expect(formatThaiDate(parseIsoDate('2026-12-31'))).toBe('31 ธ.ค. 2569');
	});

	it('shows a month in the Buddhist era', () => {
		expect(formatThaiMonth(parseYearMonth('2025-03'))).toBe('มี.ค. 2568');
		expect(formatThaiMonth(parseYearMonth('2025-03'), 'long')).toBe('มีนาคม 2568');
	});
});

describe('date parsing', () => {
	it('rejects text that is not a calendar date', () => {
		expect(() => parseIsoDate('2025-02-30')).toThrow();
		expect(() => parseIsoDate('2025-2-3')).toThrow();
		expect(() => parseYearMonth('2025-13')).toThrow();
	});

	it('lists every month across a year boundary', () => {
		expect(monthsBetween(parseYearMonth('2024-11'), parseYearMonth('2025-02'))).toEqual([
			'2024-11',
			'2024-12',
			'2025-01',
			'2025-02'
		]);
	});
});

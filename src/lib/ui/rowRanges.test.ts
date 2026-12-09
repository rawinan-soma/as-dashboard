import { describe, expect, it } from 'vitest';
import { rowRanges } from './rowRanges';

describe('rowRanges', () => {
	it('joins consecutive rows into one run', () => {
		expect(rowRanges([3, 4, 5, 9, 12, 13])).toEqual(['3–5', '9', '12–13']);
	});

	it('groups thousands', () => {
		expect(rowRanges([1999, 2000, 2001])).toEqual(['1,999–2,001']);
	});

	it('handles one row and none', () => {
		expect(rowRanges([45])).toEqual(['45']);
		expect(rowRanges([])).toEqual([]);
	});
});

import { describe, expect, it } from 'vitest';
import { stepThumb } from './rangeKeys';

const LAST = 32;

describe('month range slider keys', () => {
	it('moves one month per arrow key', () => {
		expect(stepThumb({ from: 4, to: 10 }, 'from', 'ArrowRight', LAST)).toEqual({ from: 5, to: 10 });
		expect(stepThumb({ from: 4, to: 10 }, 'to', 'ArrowLeft', LAST)).toEqual({ from: 4, to: 9 });
	});

	it('sends Home and End to the ends the thumb may reach', () => {
		expect(stepThumb({ from: 4, to: 10 }, 'from', 'Home', LAST)).toEqual({ from: 0, to: 10 });
		expect(stepThumb({ from: 4, to: 10 }, 'from', 'End', LAST)).toEqual({ from: 10, to: 10 });
		expect(stepThumb({ from: 4, to: 10 }, 'to', 'Home', LAST)).toEqual({ from: 4, to: 4 });
		expect(stepThumb({ from: 4, to: 10 }, 'to', 'End', LAST)).toEqual({ from: 4, to: LAST });
	});

	it('never lets a thumb pass the other thumb or leave the months', () => {
		expect(stepThumb({ from: 7, to: 7 }, 'from', 'ArrowRight', LAST)).toEqual({ from: 7, to: 7 });
		expect(stepThumb({ from: 7, to: 7 }, 'to', 'ArrowLeft', LAST)).toEqual({ from: 7, to: 7 });
		expect(stepThumb({ from: 0, to: 7 }, 'from', 'ArrowLeft', LAST)).toEqual({ from: 0, to: 7 });
		expect(stepThumb({ from: 0, to: 30 }, 'to', 'PageUp', LAST)).toEqual({ from: 0, to: LAST });
	});

	it('ignores keys that are not slider keys', () => {
		expect(stepThumb({ from: 4, to: 10 }, 'from', 'Tab', LAST)).toBeNull();
		expect(stepThumb({ from: 4, to: 10 }, 'to', 'Enter', LAST)).toBeNull();
	});
});

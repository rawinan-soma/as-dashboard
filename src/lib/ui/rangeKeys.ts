/** Which end of the month range a slider thumb moves. */
export type Thumb = 'from' | 'to';

/** A month range as indices into the list of months, `from <= to`. */
export interface IndexRange {
	from: number;
	to: number;
}

const STEP: Record<string, number> = {
	ArrowLeft: -1,
	ArrowDown: -1,
	ArrowRight: 1,
	ArrowUp: 1,
	PageDown: -12,
	PageUp: 12
};

/** The lowest and highest month a thumb may take: a thumb never passes the other one. */
export function thumbBounds(range: IndexRange, thumb: Thumb, last: number): [number, number] {
	return thumb === 'from' ? [0, range.to] : [range.from, last];
}

/**
 * The range after a slider key on one thumb, or null for a key the slider does not handle.
 * `last` is the index of the newest month.
 */
export function stepThumb(
	range: IndexRange,
	thumb: Thumb,
	key: string,
	last: number
): IndexRange | null {
	const [min, max] = thumbBounds(range, thumb, last);
	const current = range[thumb];
	let next: number;
	if (key === 'Home') next = min;
	else if (key === 'End') next = max;
	else if (key in STEP) next = Math.min(max, Math.max(min, current + STEP[key]));
	else return null;
	return { ...range, [thumb]: next };
}

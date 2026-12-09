import type { Attachment } from 'svelte/attachments';

/** Room the stacked headings must leave for rows; below it they stop stacking. */
const ROWS_ROOM = 100;

/**
 * Stacks the `[data-stick]` headings inside a scroller: each one sticks below the headings
 * before it and above the headings after it, so every heading stays on screen while rows
 * scroll under them. When the scroller is too short for that (the history dock is open),
 * each heading sticks only to the top and the next one slides over it.
 *
 * Writes on each heading's parent: `--stick-top` and `--stick-bottom` for the heading,
 * `--row-mt` and `--row-mb` as scroll margins that keep a revealed row clear of headings.
 */
export const stickyStack: Attachment<HTMLElement> = (node) => {
	const observed = new Set<HTMLElement>();
	const resize = new ResizeObserver(() => update());
	resize.observe(node);

	function update() {
		const heads = [...node.querySelectorAll<HTMLElement>('[data-stick]')];
		for (const h of observed) {
			if (heads.includes(h)) continue;
			resize.unobserve(h);
			observed.delete(h);
		}
		for (const h of heads) {
			if (observed.has(h)) continue;
			resize.observe(h);
			observed.add(h);
		}
		restack(node);
	}

	const mutations = new MutationObserver(update);
	mutations.observe(node, { childList: true, subtree: true });
	update();
	return () => {
		resize.disconnect();
		mutations.disconnect();
	};
};

/**
 * Recomputes the stack now. Call it before scrolling a row into view in the same update
 * that resized the scroller, since the observers only catch up at the next frame.
 */
export function restack(node: HTMLElement) {
	const heads = [...node.querySelectorAll<HTMLElement>('[data-stick]')];
	const heights = heads.map((h) => h.offsetHeight);
	const total = heights.reduce((a, b) => a + b, 0);
	const stack = total + ROWS_ROOM <= node.clientHeight;
	let above = 0;
	heads.forEach((head, i) => {
		const below = total - above - heights[i];
		const vars = head.parentElement!.style;
		vars.setProperty('--stick-top', stack ? `${above}px` : '0px');
		vars.setProperty('--stick-bottom', stack ? `${below}px` : 'auto');
		vars.setProperty('--row-mt', `${(stack ? above : 0) + heights[i] + 4}px`);
		vars.setProperty('--row-mb', `${(stack ? below : 0) + 4}px`);
		above += heights[i];
	});
}

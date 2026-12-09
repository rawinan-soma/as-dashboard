import type { Attachment } from 'svelte/attachments';

/**
 * Sets `data-more` on a scroller while content remains below its visible area, so CSS can
 * fade the bottom edge. The scroller must hold one wrapper element around its content.
 */
export const scrollFade: Attachment<HTMLElement> = (node) => {
	const update = () =>
		node.toggleAttribute('data-more', node.scrollTop + node.clientHeight < node.scrollHeight - 1);
	const resize = new ResizeObserver(update);
	resize.observe(node);
	if (node.firstElementChild) resize.observe(node.firstElementChild);
	node.addEventListener('scroll', update, { passive: true });
	update();
	return () => {
		resize.disconnect();
		node.removeEventListener('scroll', update);
	};
};

<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Ellipsis, LoaderCircle } from 'lucide';
	import Icon from '$lib/components/Icon.svelte';

	interface Props {
		label: string;
		busy: boolean;
		/** `role="menuitem"` buttons; one with `aria-disabled="true"` is skipped when clicked. */
		children: Snippet;
	}

	let { label, busy, children }: Props = $props();

	const id = $props.id();
	const WIDTH = 224;
	let trigger: HTMLButtonElement;
	let menu: HTMLDivElement;
	let open = $state(false);

	const items = () => [...menu.querySelectorAll<HTMLElement>('[role="menuitem"]')];

	/** The menu sits in the top layer, so the table box's rounded clip never cuts it off. */
	function place() {
		const anchor = trigger.getBoundingClientRect();
		menu.style.left = `${Math.max(8, anchor.right - WIDTH)}px`;
		menu.style.top = `${anchor.bottom + 4}px`;
	}

	function flipIfClipped() {
		const anchor = trigger.getBoundingClientRect();
		const box = menu.getBoundingClientRect();
		if (box.bottom > window.innerHeight - 8) {
			menu.style.top = `${anchor.top - box.height - 4}px`;
		}
	}

	function move(event: KeyboardEvent) {
		const list = items();
		const at = list.indexOf(document.activeElement as HTMLElement);
		const next = {
			ArrowDown: (at + 1) % list.length,
			ArrowUp: (at - 1 + list.length) % list.length,
			Home: 0,
			End: list.length - 1
		}[event.key];
		if (next !== undefined) {
			event.preventDefault();
			list[next]?.focus();
		} else if (event.key === 'Tab') {
			menu.hidePopover();
		}
	}

	$effect(() => {
		if (!open) return;
		const close = () => menu.hidePopover();
		window.addEventListener('scroll', close, { capture: true, passive: true });
		window.addEventListener('resize', close);
		return () => {
			window.removeEventListener('scroll', close, { capture: true });
			window.removeEventListener('resize', close);
		};
	});
</script>

<button
	bind:this={trigger}
	type="button"
	popovertarget="{id}-menu"
	aria-haspopup="menu"
	aria-expanded={open}
	aria-label={label}
	title={label}
	aria-busy={busy}
	class="inline-flex size-8 items-center justify-center rounded-md text-ink-subtle transition-colors duration-(--duration-state) hover:bg-panel hover:text-ink aria-expanded:bg-panel aria-expanded:text-ink"
>
	<Icon icon={busy ? LoaderCircle : Ellipsis} size={16} class={busy ? 'animate-spin' : ''} />
</button>

<div
	bind:this={menu}
	id="{id}-menu"
	popover="auto"
	role="menu"
	aria-label={label}
	tabindex="-1"
	style:width="{WIDTH}px"
	class="fixed inset-auto m-0 rounded-[10px] border border-line bg-surface p-1 text-ink shadow-floating"
	onbeforetoggle={(event) => {
		if (event.newState === 'open') place();
	}}
	ontoggle={(event) => {
		open = event.newState === 'open';
		if (open) {
			flipIfClipped();
			items()[0]?.focus();
		}
	}}
	onkeydown={move}
	onclickcapture={(event) => {
		const item = (event.target as HTMLElement).closest('[role="menuitem"]');
		if (!item) return;
		if (item.getAttribute('aria-disabled') === 'true') {
			event.preventDefault();
			event.stopPropagation();
			return;
		}
		menu.hidePopover();
	}}
>
	{@render children()}
</div>

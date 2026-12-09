<script lang="ts">
	import { onMount } from 'svelte';
	import { quintOut } from 'svelte/easing';
	import { prefersReducedMotion } from 'svelte/motion';
	import { fade, fly } from 'svelte/transition';
	import { CircleCheck, X } from 'lucide';
	import Icon from '$lib/components/Icon.svelte';

	let { message, duration = 5000 }: { message: string; duration?: number } = $props();

	// Opened after mount, not server-rendered: a live region announces only content added to it.
	let open = $state(false);
	let hovered = $state(false);
	let focused = $state(false);

	onMount(() => {
		open = true;
	});

	$effect(() => {
		if (!open || hovered || focused) return;
		const timer = setTimeout(() => (open = false), duration);
		return () => clearTimeout(timer);
	});

	const enter = (node: Element) =>
		prefersReducedMotion.current
			? fade(node, { duration: 180 })
			: fly(node, { y: -8, duration: 220, easing: quintOut });
</script>

<div
	role="status"
	onmouseenter={() => (hovered = true)}
	onmouseleave={() => (hovered = false)}
	onfocusin={() => (focused = true)}
	onfocusout={() => (focused = false)}
	class="fixed top-4 left-1/2 z-[2000] w-max max-w-[calc(100vw-2rem)] -translate-x-1/2"
>
	{#if open}
		<div
			in:enter
			out:fade={{ duration: 180 }}
			class="flex items-center gap-2.5 rounded-[12px] border border-line bg-surface py-2 pr-2 pl-3.5 text-sm text-ink shadow-floating"
		>
			<Icon icon={CircleCheck} size={16} class="shrink-0 text-accent" />
			<p>{message}</p>
			<button
				type="button"
				aria-label="ปิด"
				onclick={() => (open = false)}
				class="grid size-7 shrink-0 place-items-center rounded-md text-ink-subtle transition-colors duration-(--duration-state) hover:bg-panel hover:text-ink"
			>
				<Icon icon={X} size={15} />
			</button>
		</div>
	{/if}
</div>

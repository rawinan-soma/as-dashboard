<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { errorCopy } from '$lib/ui/error-copy';

	const copy = $derived(errorCopy(page.status, page.error?.message));
</script>

<svelte:head>
	<title>{copy.title} · Dashboard แผนที่สารหนู</title>
</svelte:head>

<div class="grid h-full place-items-center bg-panel p-6">
	<div class="w-full max-w-md rounded-[10px] border border-line bg-surface px-6 py-5">
		<p class="tabular text-sm text-ink-subtle">{page.status}</p>
		<h1 class="mt-1 text-lg font-semibold text-balance">{copy.title}</h1>
		<p class="mt-1 text-sm text-ink-muted">{copy.detail}</p>
		<a
			href={resolve('/')}
			class="mt-5 inline-flex h-9 items-center rounded-md bg-accent px-3.5 text-sm font-medium text-white transition-colors duration-(--duration-state) hover:bg-accent-strong"
		>
			กลับไปที่แผนที่
		</a>
	</div>
</div>

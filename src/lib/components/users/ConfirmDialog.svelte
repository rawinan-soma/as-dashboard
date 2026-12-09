<script lang="ts">
	import type { SubmitFunction } from '@sveltejs/kit';
	import type { Snippet } from 'svelte';
	import { enhance } from '$app/forms';
	import { LoaderCircle } from 'lucide';
	import Icon from '$lib/components/Icon.svelte';
	import ModalDialog from './ModalDialog.svelte';

	interface Props {
		title: string;
		action: string;
		fields: Record<string, string | number>;
		confirmLabel: string;
		pending: boolean;
		submit: SubmitFunction;
		onCancel: () => void;
		children: Snippet;
	}

	let { title, action, fields, confirmLabel, pending, submit, onCancel, children }: Props =
		$props();

	const id = $props.id();
</script>

<ModalDialog labelledby="{id}-title" onDismiss={() => !pending && onCancel()}>
	<form method="POST" {action} use:enhance={submit}>
		{#each Object.entries(fields) as [name, value] (name)}
			<input type="hidden" {name} {value} />
		{/each}
		<div class="px-5 pt-4 pb-5">
			<h2 id="{id}-title" class="text-base font-semibold tracking-[-0.005em] text-balance">
				{title}
			</h2>
			<div class="mt-1.5 text-sm text-ink-muted">{@render children()}</div>
		</div>
		<div class="flex justify-end gap-2 border-t border-line px-5 py-3">
			<button
				type="button"
				data-autofocus
				disabled={pending}
				class="rounded-md px-3 py-1.5 text-sm font-medium text-ink-muted transition-colors duration-(--duration-state) hover:bg-panel hover:text-ink disabled:opacity-50"
				onclick={onCancel}
			>
				ยกเลิก
			</button>
			<button
				type="submit"
				disabled={pending}
				class="inline-flex items-center gap-1.5 rounded-md bg-accent px-3.5 py-1.5 text-sm font-medium text-white transition-colors duration-(--duration-state) hover:bg-accent-strong disabled:cursor-progress"
			>
				{#if pending}
					<Icon icon={LoaderCircle} size={15} class="animate-spin" />
				{/if}
				{confirmLabel}
			</button>
		</div>
	</form>
</ModalDialog>

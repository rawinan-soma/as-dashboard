<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		labelledby: string;
		/** Called on Esc. Without it, Esc does nothing: only a button inside can close the dialog. */
		onDismiss?: () => void;
		children: Snippet;
	}

	let { labelledby, onDismiss, children }: Props = $props();

	let dialog: HTMLDialogElement;

	/** Open while mounted: the parent closes the dialog by unmounting it. */
	$effect(() => {
		const opener = document.activeElement;
		dialog.showModal();
		dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus();
		return () => {
			if (opener instanceof HTMLElement && opener.isConnected && opener.checkVisibility()) {
				opener.focus();
			}
		};
	});
</script>

<dialog
	bind:this={dialog}
	aria-labelledby={labelledby}
	class="m-auto w-[min(30rem,calc(100vw-2rem))] rounded-[12px] border border-line bg-surface p-0 text-ink shadow-floating backdrop:bg-ink/25"
	oncancel={(event) => {
		event.preventDefault();
		onDismiss?.();
	}}
	onclose={() => {
		// Chrome lets a second Esc close a modal without a cancel event. Reopen, then treat it as
		// one more Esc: the parent unmounts the dialog if Esc may dismiss it.
		if (!dialog.isConnected) return;
		dialog.showModal();
		onDismiss?.();
	}}
>
	{@render children()}
</dialog>

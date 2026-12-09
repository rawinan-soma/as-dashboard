<script lang="ts">
	import { Check, Copy } from 'lucide';
	import Icon from '$lib/components/Icon.svelte';
	import { formatThaiDateTime } from '$lib/domain/dates';
	import type { IssuedLink } from '$lib/users/contract';
	import ModalDialog from './ModalDialog.svelte';

	interface Props {
		link: IssuedLink;
		onDone: () => void;
	}

	let { link, onDone }: Props = $props();

	const id = $props.id();
	let field: HTMLInputElement;
	let copy = $state<'idle' | 'copied' | 'manual'>('idle');

	async function copyLink() {
		try {
			await navigator.clipboard.writeText(link.url);
			copy = 'copied';
		} catch {
			field.focus();
			field.select();
			copy = 'manual';
		}
	}
</script>

<ModalDialog labelledby="{id}-title">
	<div class="px-5 pt-4 pb-5">
		<h2 id="{id}-title" class="text-base font-semibold tracking-[-0.005em]">
			ลิงก์ตั้งรหัสผ่านของ <span class="break-all">{link.email}</span>
		</h2>
		<p class="mt-1 text-sm text-ink-muted">ส่งลิงก์นี้ให้เจ้าตัวเองนอกระบบ ระบบไม่ส่งอีเมล</p>

		<label for="{id}-url" class="sr-only">ลิงก์ตั้งรหัสผ่าน</label>
		<div class="mt-4 flex items-stretch gap-2">
			<input
				bind:this={field}
				id="{id}-url"
				type="text"
				readonly
				value={link.url}
				class="h-9 min-w-0 flex-1 rounded-md border border-line-strong bg-panel px-3 text-[13px] text-ink"
				onfocus={(e) => e.currentTarget.select()}
			/>
			<button
				type="button"
				data-autofocus
				class="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md bg-accent px-3.5 text-sm font-medium text-white transition-colors duration-(--duration-state) hover:bg-accent-strong"
				onclick={copyLink}
			>
				<Icon icon={copy === 'copied' ? Check : Copy} size={15} />
				{copy === 'copied' ? 'คัดลอกแล้ว' : 'คัดลอก'}
			</button>
		</div>
		<p class="tabular mt-2 text-sm text-ink-muted">
			ใช้ได้ครั้งเดียว ถึง {formatThaiDateTime(new Date(link.expiresAt))}
		</p>
		<p class="text-sm text-ink" aria-live="polite">
			{#if copy === 'manual'}
				คัดลอกอัตโนมัติไม่ได้ เลือกลิงก์ไว้ให้แล้ว กด Ctrl+C เพื่อคัดลอก
			{/if}
		</p>

		<p class="mt-4 rounded-md bg-panel px-3 py-2 text-sm text-ink">
			ปิดหน้าต่างนี้แล้วจะดูลิงก์นี้อีกไม่ได้ ถ้าลิงก์หาย ให้ออกลิงก์ใหม่
		</p>
	</div>
	<div class="flex justify-end border-t border-line px-5 py-3">
		<button
			type="button"
			class="rounded-md border border-line-strong bg-surface px-3.5 py-1.5 text-sm font-medium transition-colors duration-(--duration-state) hover:border-accent hover:text-accent-strong"
			onclick={onDone}
		>
			เสร็จ
		</button>
	</div>
</ModalDialog>

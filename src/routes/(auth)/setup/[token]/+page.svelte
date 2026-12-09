<script lang="ts">
	import type { SubmitFunction } from '@sveltejs/kit';
	import type { Attachment } from 'svelte/attachments';
	import { enhance } from '$app/forms';
	import { CircleAlert, LoaderCircle } from 'lucide';
	import AccessContactLinks from '$lib/components/AccessContactLinks.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import {
		faultyField,
		setupRefusalMessage,
		type PasswordField,
		type SetupRefusal
	} from '$lib/auth/contract';
	import type { PageData } from './$types';

	let { data, form }: { data: PageData; form: SetupRefusal | null } = $props();

	const refusal = $derived(form?.reason === 'link' ? null : form);
	const usable = $derived(data.email !== null && form?.reason !== 'link');
	const faulty = $derived<PasswordField | null>(refusal && faultyField(refusal));

	let pending = $state(false);
	// A field typed in since the refusal drops its red border; the message stays until the next submit.
	let edited = $state<Partial<Record<PasswordField, boolean>>>({});
	let password = $state<HTMLInputElement>();
	let confirm = $state<HTMLInputElement>();

	const focus: Attachment<HTMLElement> = (element) => element.focus();

	const submit: SubmitFunction = () => {
		pending = true;
		return async ({ update }) => {
			await update();
			pending = false;
			if (faulty === 'password') {
				password!.value = '';
				confirm!.value = '';
				password!.focus();
			} else if (faulty === 'confirm') {
				confirm!.value = '';
				confirm!.focus();
			}
		};
	};

	const field =
		'mt-1 h-9 w-full rounded-md border border-line-strong bg-surface px-3 text-sm focus-visible:border-accent aria-[invalid=true]:border-error';

	const describedBy = (name: PasswordField, hint?: string) =>
		[hint, faulty === name ? 'refusal' : undefined].filter(Boolean).join(' ') || undefined;
</script>

<svelte:head>
	<title>ตั้งรหัสผ่าน · Dashboard แผนที่สารหนู</title>
</svelte:head>

<div class="w-full max-w-[380px] rounded-[10px] border border-line bg-surface">
	{#if usable}
		<form method="POST" class="px-6 pt-6 pb-6" use:enhance={submit} onsubmit={() => (edited = {})}>
			<h1 class="text-lg font-semibold tracking-[-0.005em]">ตั้งรหัสผ่าน</h1>
			<p class="mt-0.5 text-sm text-ink-muted">
				สำหรับ <span class="tabular font-medium [overflow-wrap:anywhere] text-ink">
					{data.email}
				</span>
			</p>

			<input
				type="email"
				name="username"
				autocomplete="username"
				value={data.email}
				readonly
				hidden
			/>

			<div class="mt-5 space-y-3.5">
				<div>
					<label for="password" class="text-xs text-ink-muted">รหัสผ่านใหม่</label>
					<input
						bind:this={password}
						id="password"
						name="password"
						type="password"
						autocomplete="new-password"
						required
						aria-invalid={faulty === 'password' && !edited.password ? 'true' : undefined}
						oninput={() => (edited.password = true)}
						aria-describedby={describedBy('password', 'password-hint')}
						class={field}
						{@attach faulty === 'confirm' ? undefined : focus}
					/>
					<p id="password-hint" class="mt-1 text-xs text-ink-muted">อย่างน้อย 12 ตัวอักษร</p>
				</div>
				<div>
					<label for="confirm" class="text-xs text-ink-muted">ยืนยันรหัสผ่านใหม่</label>
					<input
						bind:this={confirm}
						id="confirm"
						name="confirm"
						type="password"
						autocomplete="new-password"
						required
						aria-invalid={faulty === 'confirm' && !edited.confirm ? 'true' : undefined}
						oninput={() => (edited.confirm = true)}
						aria-describedby={describedBy('confirm')}
						class={field}
						{@attach faulty === 'confirm' ? focus : undefined}
					/>
				</div>
			</div>

			<p
				id="refusal"
				class="tabular mt-3 flex items-start gap-1.5 text-sm text-error empty:hidden"
				aria-live="polite"
			>
				{#if refusal}
					<Icon icon={CircleAlert} size={14} class="mt-[3px] shrink-0" />
					{setupRefusalMessage(refusal)}
				{/if}
			</p>

			<button
				type="submit"
				disabled={pending}
				class="mt-5 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-md bg-accent px-3.5 text-sm font-medium text-white transition-colors duration-(--duration-state) hover:bg-accent-strong disabled:cursor-progress disabled:hover:bg-accent"
			>
				{#if pending}
					<Icon icon={LoaderCircle} size={15} class="animate-spin" />
					กำลังตั้งรหัสผ่าน
				{:else}
					ตั้งรหัสผ่าน
				{/if}
			</button>
		</form>
	{:else}
		<div class="px-6 pt-6 pb-6">
			<!-- Focused when a submit finds the link gone, so focus does not fall back to the page. -->
			<h1
				tabindex="-1"
				class="text-lg font-semibold tracking-[-0.005em] outline-none"
				{@attach form?.reason === 'link' ? focus : undefined}
			>
				ลิงก์นี้ใช้ไม่ได้แล้ว
			</h1>
			<p class="mt-0.5 text-sm text-ink-muted">ลิงก์ตั้งรหัสผ่านใช้ได้ครั้งเดียว ภายใน 72 ชั่วโมง</p>
		</div>

		<div class="border-t border-line px-6 py-4 text-[13px] text-ink-muted">
			<p>ขอลิงก์ใหม่จาก{data.contact?.name ? ` ${data.contact.name}` : 'ผู้ดูแลระบบ'}</p>
			{#if data.contact}
				<AccessContactLinks phone={data.contact.phone} email={data.contact.email} />
			{/if}
		</div>
	{/if}
</div>

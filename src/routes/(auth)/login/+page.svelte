<script lang="ts">
	import type { SubmitFunction } from '@sveltejs/kit';
	import { untrack } from 'svelte';
	import type { Attachment } from 'svelte/attachments';
	import { enhance } from '$app/forms';
	import { CircleAlert, LoaderCircle } from 'lucide';
	import Icon from '$lib/components/Icon.svelte';
	import { refusalMessage, type SignInRefusal } from '$lib/auth/contract';
	import type { PageData } from './$types';

	let { data, form }: { data: PageData; form: SignInRefusal | null } = $props();

	// Bound, not a one-way `value`: that emptied the field while the request ran.
	let email = $state(untrack(() => form?.email ?? ''));
	let pending = $state(false);
	let password: HTMLInputElement;

	const focus: Attachment<HTMLElement> = (element) => element.focus();

	const submit: SubmitFunction = () => {
		pending = true;
		return async ({ update }) => {
			await update();
			pending = false;
			if (form) {
				password.value = '';
				password.focus();
			}
		};
	};

	const field =
		'mt-1 h-9 w-full rounded-md border border-line-strong bg-surface px-3 text-sm focus-visible:border-accent aria-[invalid=true]:border-error';
</script>

<svelte:head>
	<title>เข้าระบบ · Dashboard แผนที่สารหนู</title>
</svelte:head>

<div class="w-full max-w-[380px] rounded-[10px] border border-line bg-surface">
	<form method="POST" class="px-6 pt-6 pb-6" use:enhance={submit}>
		<h1 class="text-lg font-semibold tracking-[-0.005em]">Dashboard แผนที่สารหนู</h1>
		<p class="mt-0.5 text-sm text-ink-muted">เข้าระบบด้วยอีเมลและรหัสผ่านของคุณ</p>

		<div class="mt-5 space-y-3.5">
			<div>
				<label for="email" class="text-xs text-ink-muted">อีเมล</label>
				<input
					id="email"
					name="email"
					type="email"
					autocomplete="username"
					spellcheck="false"
					required
					aria-invalid={form ? 'true' : undefined}
					aria-describedby={form ? 'refusal' : undefined}
					bind:value={email}
					class={field}
					{@attach form ? undefined : focus}
				/>
			</div>
			<div>
				<label for="password" class="text-xs text-ink-muted">รหัสผ่าน</label>
				<input
					bind:this={password}
					id="password"
					name="password"
					type="password"
					autocomplete="current-password"
					required
					aria-invalid={form ? 'true' : undefined}
					aria-describedby={form ? 'refusal' : undefined}
					class={field}
					{@attach form ? focus : undefined}
				/>
			</div>
		</div>

		<p
			id="refusal"
			class="tabular mt-3 flex items-start gap-1.5 text-sm text-error empty:hidden"
			aria-live="polite"
		>
			{#if form}
				<Icon icon={CircleAlert} size={14} class="mt-[3px] shrink-0" />
				{refusalMessage(form)}
			{/if}
		</p>

		<button
			type="submit"
			disabled={pending}
			class="mt-5 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-md bg-accent px-3.5 text-sm font-medium text-white transition-colors duration-(--duration-state) hover:bg-accent-strong disabled:cursor-progress disabled:hover:bg-accent"
		>
			{#if pending}
				<Icon icon={LoaderCircle} size={15} class="animate-spin" />
				กำลังเข้าระบบ
			{:else}
				เข้าระบบ
			{/if}
		</button>
	</form>

	<div class="border-t border-line px-6 py-4 text-[13px] text-ink-muted">
		{#if data.contact}
			{@const { name, phone, email } = data.contact}
			<p>ลืมรหัสผ่านหรือยังไม่มีบัญชี ติดต่อ{name ? ` ${name}` : 'ผู้ดูแลระบบ'}</p>
			{#if phone || email}
				<p class="tabular mt-1 flex flex-wrap gap-x-4 gap-y-0.5">
					{#if phone}
						<a
							href="tel:{phone.replace(/[^\d+]/g, '')}"
							class="font-medium text-accent-strong underline-offset-3 hover:underline"
						>
							{phone}
						</a>
					{/if}
					{#if email}
						<a
							href="mailto:{email}"
							class="font-medium [overflow-wrap:anywhere] text-accent-strong underline-offset-3 hover:underline"
						>
							{email}
						</a>
					{/if}
				</p>
			{/if}
		{:else}
			<p>ลืมรหัสผ่านหรือยังไม่มีบัญชี ขอลิงก์ตั้งรหัสผ่านจากผู้ดูแลระบบ</p>
		{/if}
	</div>
</div>

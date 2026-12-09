<script lang="ts">
	import '../app.css';
	import favicon from '$lib/assets/favicon.svg';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	const menu = [
		{ href: '/', label: 'แผนที่', adminOnly: false },
		{ href: '/admin/users', label: 'ผู้ใช้', adminOnly: true },
		{ href: '/admin/import', label: 'นำเข้า', adminOnly: true },
		{ href: '/admin/audit', label: 'บันทึกการกระทำ', adminOnly: true }
	];

	const items = $derived(menu.filter((item) => !item.adminOnly || data.role === 'admin'));
	const isCurrent = (href: string) =>
		href === '/' ? page.url.pathname === '/' : page.url.pathname.startsWith(href);
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<title>Dashboard แผนที่สารหนู</title>
</svelte:head>

<div class="flex h-full flex-col">
	<header
		class="z-[1100] flex h-14 shrink-0 items-center gap-6 border-b border-line bg-surface px-5"
	>
		<div class="flex items-center gap-2.5">
			<a href={resolve('/')} class="text-base font-semibold tracking-[-0.005em] text-ink">
				Dashboard แผนที่สารหนู
			</a>
			{#if page.data.mapData?.source === 'fixture'}
				<span
					class="rounded-full border border-line-strong px-2 py-px text-xs text-ink-muted"
					title="ข้อมูลทั้งหมดในหน้านี้เป็นข้อมูลสมมติสำหรับการพัฒนา"
				>
					ข้อมูลสมมติ
				</span>
			{/if}
		</div>
		<nav aria-label="เมนูหลัก" class="flex h-full items-center gap-1">
			{#each items as item (item.href)}
				<!-- eslint-disable svelte/no-navigation-without-resolve -- typed resolve() rejects admin routes not yet in this tree; the app has no base path -->
				<a
					href={item.href}
					aria-current={isCurrent(item.href) ? 'page' : undefined}
					class="rounded-md px-3 py-1.5 text-sm text-ink-muted transition-colors duration-(--duration-state) hover:bg-panel hover:text-ink aria-[current=page]:bg-accent-tint aria-[current=page]:font-medium aria-[current=page]:text-accent-strong"
				>
					{item.label}
				</a>
				<!-- eslint-enable svelte/no-navigation-without-resolve -->
			{/each}
		</nav>
	</header>
	<main class="min-h-0 flex-1 overflow-auto">
		{@render children()}
	</main>
</div>

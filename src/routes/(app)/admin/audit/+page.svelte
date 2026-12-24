<script lang="ts">
	import { resolve } from '$app/paths';
	import { ArrowRight, ChevronLeft, ChevronRight, type IconNode } from 'lucide';
	import Icon from '$lib/components/Icon.svelte';
	import { AUDIT_ACTION_LABEL, AUDIT_PAGE_SIZE } from '$lib/audit/contract';
	import { formatThaiDateTime } from '$lib/domain/dates';
	import { ROLE_LABEL } from '$lib/users/contract';
	import { KIND_META } from '$lib/ui/meta';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const first = $derived((data.page - 1) * AUDIT_PAGE_SIZE + 1);
	const last = $derived(first + data.entries.length - 1);
	const number = (n: number) => n.toLocaleString('th-TH');

	const pageHref = (page: number) =>
		page === 1 ? resolve('/admin/audit') : `${resolve('/admin/audit')}?page=${page}`;

	const pager = $derived([
		{ label: 'ใหม่กว่า', icon: ChevronLeft, to: data.page > 1 ? data.page - 1 : null },
		{ label: 'เก่ากว่า', icon: ChevronRight, to: data.page < data.pageCount ? data.page + 1 : null }
	] satisfies { label: string; icon: IconNode; to: number | null }[]);
</script>

<svelte:head>
	<title>บันทึกการกระทำของผู้ดูแล · Dashboard แผนที่สารหนู</title>
</svelte:head>

<div class="mx-auto max-w-[1040px] px-8 pt-8 pb-16">
	<header>
		<h1 class="text-xl font-semibold tracking-[-0.005em] text-balance">บันทึกการกระทำของผู้ดูแล</h1>
		<p class="mt-1 max-w-[72ch] text-sm text-ink-muted">
			ใครนำเข้าข้อมูล เพิ่มหรือลบผู้ใช้ ออกลิงก์ตั้งรหัสผ่าน หรือเปลี่ยนบทบาท และทำเมื่อไร บันทึกนี้เพิ่มได้อย่างเดียว
			แก้หรือลบไม่ได้ และไม่บันทึกการดูข้อมูล การเข้าระบบ หรือคำสั่งบนเซิร์ฟเวอร์
		</p>
	</header>

	{#if data.total === 0}
		<p
			class="mt-7 rounded-[10px] border border-line px-4 py-10 text-center text-sm text-ink-subtle"
		>
			ยังไม่มีการกระทำของผู้ดูแล
		</p>
	{:else}
		<div class="mt-7 overflow-hidden rounded-[10px] border border-line">
			<table class="w-full table-fixed text-sm">
				<caption class="sr-only">
					บันทึกการกระทำของผู้ดูแล รายการที่ {first} ถึง {last} จาก {data.total} ใหม่สุดก่อน
				</caption>
				<colgroup>
					<col class="w-[10rem]" />
					<col class="w-[15rem]" />
					<col class="w-[11rem]" />
					<col />
				</colgroup>
				<thead class="bg-panel text-left text-xs text-ink-muted">
					<tr>
						<th scope="col" class="py-2 pr-3 pl-4 font-medium">วันเวลา</th>
						<th scope="col" class="px-3 py-2 font-medium">ผู้ทำ</th>
						<th scope="col" class="px-3 py-2 font-medium">การกระทำ</th>
						<th scope="col" class="py-2 pr-4 pl-3 font-medium">รายละเอียด</th>
					</tr>
				</thead>
				<tbody>
					{#each data.entries as entry (entry.id)}
						<tr class="border-t border-line">
							<th
								scope="row"
								class="tabular py-2.5 pr-3 pl-4 text-left font-normal whitespace-nowrap"
							>
								{formatThaiDateTime(new Date(entry.at))}
							</th>
							<td class="truncate px-3 py-2.5 text-ink-muted" title={entry.actor}>
								{entry.actor}
							</td>
							<td class="px-3 py-2.5">{AUDIT_ACTION_LABEL[entry.action]}</td>
							<td class="py-2.5 pr-4 pl-3">
								{#if entry.action === 'import'}
									{@const kinds = entry.kinds.map((k) => KIND_META[k].label).join(', ')}
									<span
										class="flex min-w-0 flex-wrap items-baseline gap-x-2"
										title="{entry.fileName} · แทนที่ {kinds}"
									>
										<span class="min-w-0 wrap-anywhere">{entry.fileName}</span>
										<span class="text-ink-muted">แทนที่ {kinds}</span>
									</span>
								{:else}
									<span class="flex min-w-0 items-center gap-2" title={entry.targetEmail}>
										<span class="truncate">{entry.targetEmail}</span>
										{#if entry.action === 'add_user'}
											<span class="shrink-0 text-ink-muted">{ROLE_LABEL[entry.role]}</span>
										{:else if entry.action === 'change_role'}
											<span class="flex shrink-0 items-center gap-1 text-ink-muted">
												<Icon icon={ArrowRight} size={13} />
												<span class="sr-only">เป็น</span>{ROLE_LABEL[entry.role]}
											</span>
										{/if}
									</span>
								{/if}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>

		<div class="mt-3 flex items-center justify-between gap-6">
			<p class="tabular text-sm text-ink-muted" aria-live="polite">
				รายการที่ {number(first)}–{number(last)} จาก {number(data.total)}
			</p>
			{#if data.pageCount > 1}
				<nav aria-label="หน้าของบันทึก" class="flex items-center gap-2">
					{#each pager as step (step.label)}
						{@const iconFirst = step.icon === ChevronLeft}
						{#if step.to === null}
							<span
								aria-disabled="true"
								class="inline-flex items-center gap-1 rounded-md border border-line px-3 py-1.5 text-sm font-medium text-ink-subtle"
							>
								{#if iconFirst}<Icon icon={step.icon} size={15} />{/if}
								{step.label}
								{#if !iconFirst}<Icon icon={step.icon} size={15} />{/if}
							</span>
						{:else}
							<!-- eslint-disable svelte/no-navigation-without-resolve -- pageHref builds on resolve() -->
							<a
								href={pageHref(step.to)}
								class="inline-flex items-center gap-1 rounded-md border border-line-strong bg-surface px-3 py-1.5 text-sm font-medium text-ink transition-colors duration-(--duration-state) hover:border-accent hover:text-accent-strong"
							>
								{#if iconFirst}<Icon icon={step.icon} size={15} />{/if}
								{step.label}
								{#if !iconFirst}<Icon icon={step.icon} size={15} />{/if}
							</a>
							<!-- eslint-enable svelte/no-navigation-without-resolve -->
						{/if}
					{/each}
				</nav>
			{/if}
		</div>
	{/if}
</div>

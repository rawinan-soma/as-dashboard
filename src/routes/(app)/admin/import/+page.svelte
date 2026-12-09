<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { ArrowRight, CircleCheck, Download, FileSpreadsheet, FileX, LoaderCircle } from 'lucide';
	import Icon from '$lib/components/Icon.svelte';
	import { formatThaiDateTime } from '$lib/domain/dates';
	import { DATA_KINDS, type DataKind } from '$lib/domain/model';
	import {
		MAX_FILE_BYTES,
		SHEET_PAIRS,
		type ImportOutcome,
		type IssueGroup
	} from '$lib/import/contract';
	import { KIND_META, markerSvg } from '$lib/ui/meta';
	import { rowRanges } from '$lib/ui/rowRanges';
	import type { SubmitFunction } from '@sveltejs/kit';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	/** What the import phase shows; `checking` and `importing` cover the up-to-60-second waits. */
	type Step =
		| { step: 'idle' }
		| { step: 'checking'; fileName: string }
		| {
				step: 'importing';
				fileName: string;
				replaces: Extract<ImportOutcome, { step: 'ready' }>['replaces'];
		  }
		| ImportOutcome;

	let phase = $state<Step>({ step: 'idle' });
	let input: HTMLInputElement | undefined = $state();
	let form: HTMLFormElement | undefined = $state();
	let dragging = $state(false);

	const count = new Intl.NumberFormat('en-US');
	const RANGE_CAP = 12;

	const ready = $derived(
		phase.step === 'ready' || phase.step === 'importing' ? phase.replaces : null
	);
	const replacing = $derived(new Map(ready?.map((r) => [r.kind, r.count]) ?? []));
	const busy = $derived(phase.step === 'checking' || phase.step === 'importing');

	const placesUnit: Record<DataKind, string> = {
		village: 'หมู่บ้าน',
		water: 'จุด',
		aquatic_animal: 'จุด',
		sediment: 'จุด'
	};

	function kindOfSheet(sheet: IssueGroup['sheet']): DataKind {
		return DATA_KINDS.find(
			(k) => SHEET_PAIRS[k].list === sheet || SHEET_PAIRS[k].results === sheet
		)!;
	}

	const bySheet = $derived.by(() => {
		if (phase.step !== 'invalid') return [];
		return [...Map.groupBy(phase.groups, (g) => g.sheet)].map(([sheet, groups]) => ({
			sheet,
			kind: kindOfSheet(sheet),
			groups,
			rows: groups.reduce((n, g) => n + g.rows.length, 0)
		}));
	});

	let expanded = $state(new Set<string>());
	const groupKey = (g: IssueGroup) => `${g.sheet}/${g.column}/${g.problem}`;

	function reset() {
		phase = { step: 'idle' };
		expanded = new Set();
		if (input) input.value = '';
	}

	function choose(files: FileList | null | undefined) {
		if (!files?.length || !input || !form) return;
		if (files !== input.files) input.files = files;
		// The server refuses this too, but a file far above the limit never reaches the action.
		if (files[0].size > MAX_FILE_BYTES) {
			phase = { step: 'rejected', fileName: files[0].name, message: 'ไฟล์ใหญ่เกิน 10 MB' };
			input.value = '';
			return;
		}
		form.requestSubmit(form.querySelector<HTMLButtonElement>('[data-check]'));
	}

	const submit: SubmitFunction = ({ formData, action }) => {
		const file = formData.get('file');
		const fileName = file instanceof File ? file.name : '';
		const importing = action.search.includes('import');
		if (importing && phase.step === 'ready') {
			phase = { step: 'importing', fileName, replaces: phase.replaces };
		} else {
			phase = { step: 'checking', fileName };
		}
		expanded = new Set();
		return async ({ result, update }) => {
			if (result.type === 'success' || result.type === 'failure') {
				phase = result.data as ImportOutcome;
				if (phase.step === 'done') {
					if (input) input.value = '';
					await update({ reset: false, invalidateAll: true });
				}
			} else if (result.type === 'error') {
				phase = { step: 'failed', fileName, message: 'ติดต่อระบบไม่ได้ ไม่มีข้อมูลใดเปลี่ยน ลองอีกครั้ง' };
			} else {
				await update();
			}
		};
	};

	function kindList(kinds: readonly DataKind[]): string {
		return kinds.map((k) => KIND_META[k].label).join(', ');
	}
</script>

<svelte:head>
	<title>นำเข้าข้อมูล · Dashboard แผนที่สารหนู</title>
</svelte:head>

<div class="mx-auto max-w-[880px] px-8 pt-8 pb-16">
	<header class="flex items-start justify-between gap-6">
		<div>
			<h1 class="text-xl font-semibold tracking-[-0.005em] text-balance">นำเข้าข้อมูล</h1>
			<p class="mt-1 max-w-[72ch] text-sm text-ink-muted">
				ไฟล์ .xlsx หนึ่งไฟล์แทนที่ข้อมูลทั้งหมดของแต่ละชนิดที่มี sheet ครบคู่ในไฟล์ ชนิดที่ไม่มีในไฟล์ไม่เปลี่ยน
				ถ้ามีแถวผิดแม้แถวเดียว จะไม่มีข้อมูลใดถูกนำเข้า
			</p>
		</div>
		<!-- eslint-disable svelte/no-navigation-without-resolve -- a +server route, not a page; the app has no base path -->
		<a
			href="/admin/import/template"
			download="import-template.xlsx"
			class="inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm font-medium text-accent-strong transition-colors duration-(--duration-state) hover:bg-accent-tint"
		>
			<Icon icon={Download} size={15} />
			ดาวน์โหลดแม่แบบ
		</a>
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
	</header>

	<section class="mt-7" aria-labelledby="current-heading">
		<h2 id="current-heading" class="text-sm font-semibold">
			{ready ? 'ข้อมูลที่จะเปลี่ยน' : 'ข้อมูลในระบบ'}
		</h2>
		<div class="mt-2 overflow-hidden rounded-[10px] border border-line">
			<table class="w-full text-sm">
				<thead class="bg-panel text-left text-xs text-ink-muted">
					<tr>
						<th scope="col" class="py-2 pr-3 pl-4 font-medium">ชนิด</th>
						<th scope="col" class="px-3 py-2 text-right font-medium">รายชื่อ</th>
						<th scope="col" class="px-3 py-2 text-right font-medium">ผลตรวจ</th>
						<th scope="col" class="py-2 pr-4 pl-6 font-medium">
							{ready ? 'หลังนำเข้า' : 'นำเข้าล่าสุด'}
						</th>
					</tr>
				</thead>
				<tbody>
					{#each data.current as row (row.kind)}
						{@const next = replacing.get(row.kind)}
						{@const muted = ready !== null && !next}
						<tr
							class="border-t border-line transition-colors duration-(--duration-state) {next
								? 'bg-accent-tint/60'
								: ''}"
						>
							<th scope="row" class="py-2.5 pr-3 pl-4 text-left font-medium">
								<span class="flex items-center gap-2 {muted ? 'text-ink-subtle' : ''}">
									<!-- eslint-disable-next-line svelte/no-at-html-tags -- markup comes from markerSvg -->
									{@html markerSvg(row.kind, 'neutral', { size: 18 })}
									{KIND_META[row.kind].label}
								</span>
							</th>
							{#each ['places', 'results'] as const as field (field)}
								<td class="tabular px-3 py-2.5 text-right whitespace-nowrap">
									{#if next}
										<span class="text-ink-subtle line-through decoration-ink-subtle/50">
											{count.format(row.count[field])}
										</span>
										<Icon
											icon={ArrowRight}
											size={13}
											class="mx-1 inline -translate-y-px text-ink-subtle"
										/>
										<span class="font-semibold text-ink">{count.format(next[field])}</span>
									{:else}
										<span class={muted ? 'text-ink-subtle' : ''}>
											{count.format(row.count[field])}
										</span>
									{/if}
									<span class="ml-0.5 text-xs text-ink-subtle">
										{field === 'places' ? placesUnit[row.kind] : 'แถว'}
									</span>
								</td>
							{/each}
							<td class="tabular py-2.5 pr-4 pl-6 whitespace-nowrap">
								{#if next}
									<span class="font-medium text-accent-strong">แทนที่ทั้งหมด</span>
								{:else if ready}
									<span class="text-ink-subtle">ไม่เปลี่ยน</span>
								{:else if row.importedAt}
									{formatThaiDateTime(new Date(row.importedAt))}
								{:else}
									<span class="text-ink-subtle">
										{data.source === 'fixture' ? 'ข้อมูลสมมติ ยังไม่เคยนำเข้า' : 'ยังไม่เคยนำเข้า'}
									</span>
								{/if}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</section>

	<section class="mt-8" aria-labelledby="upload-heading" aria-live="polite">
		<h2 id="upload-heading" class="text-sm font-semibold">นำเข้าไฟล์</h2>

		<form
			bind:this={form}
			method="POST"
			enctype="multipart/form-data"
			class="mt-2"
			use:enhance={submit}
		>
			<input
				bind:this={input}
				id="file"
				name="file"
				type="file"
				accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
				class="sr-only"
				onchange={(e) => choose(e.currentTarget.files)}
			/>
			<button data-check type="submit" formaction="?/check" hidden tabindex="-1">ตรวจไฟล์</button>

			{#if phase.step === 'idle'}
				<label
					for="file"
					class="flex cursor-pointer flex-col items-center rounded-[10px] border border-dashed px-6 py-9 text-center transition-colors duration-(--duration-state) {dragging
						? 'border-accent bg-accent-tint'
						: 'border-line-strong hover:border-accent hover:bg-accent-tint/40'}"
					ondragenter={(e) => {
						e.preventDefault();
						dragging = true;
					}}
					ondragover={(e) => e.preventDefault()}
					ondragleave={() => (dragging = false)}
					ondrop={(e) => {
						e.preventDefault();
						dragging = false;
						choose(e.dataTransfer?.files);
					}}
				>
					<Icon icon={FileSpreadsheet} size={28} class="text-ink-subtle" />
					<span class="mt-3 text-sm">
						ลากไฟล์ .xlsx มาวางที่นี่ หรือ
						<span class="font-medium text-accent-strong underline underline-offset-3">เลือกไฟล์</span>
					</span>
					<span class="tabular mt-1 text-xs text-ink-subtle">
						ไม่เกิน 10 MB และ 50,000 แถว ระบบตรวจทุกแถวก่อน แล้วจึงให้ยืนยัน
					</span>
				</label>
			{:else}
				<div class="rounded-[10px] border border-line">
					<div class="flex items-start gap-3 px-4 py-3.5">
						<span class="mt-0.5 shrink-0 text-ink-muted">
							{#if busy}
								<Icon icon={LoaderCircle} size={20} class="animate-spin text-accent" />
							{:else if phase.step === 'rejected' || phase.step === 'invalid' || phase.step === 'failed'}
								<Icon icon={FileX} size={20} class="text-error" />
							{:else if phase.step === 'ready' || phase.step === 'done'}
								<Icon icon={CircleCheck} size={20} class="text-accent" />
							{/if}
						</span>
						<div class="min-w-0 flex-1">
							<p class="truncate text-sm text-ink-muted" title={phase.fileName}>{phase.fileName}</p>
							{#if phase.step === 'checking'}
								<p class="mt-0.5 font-medium">กำลังตรวจทุกแถว อาจใช้เวลาถึงหนึ่งนาที</p>
							{:else if phase.step === 'importing'}
								<p class="mt-0.5 font-medium">
									กำลังนำเข้า {kindList(phase.replaces.map((r) => r.kind))}
								</p>
								<p class="mt-0.5 text-sm text-ink-muted">อย่าปิดหน้านี้จนกว่าจะเสร็จ</p>
							{:else if phase.step === 'rejected'}
								<p class="mt-0.5 font-medium text-error">ไม่รับไฟล์นี้ ไม่มีข้อมูลใดถูกนำเข้า</p>
								<p class="mt-0.5 text-sm text-ink">{phase.message}</p>
							{:else if phase.step === 'invalid'}
								<p class="tabular mt-0.5 font-medium text-error">
									พบข้อผิดพลาด {count.format(phase.issueCount)} รายการ ใน {bySheet.length} sheet ไม่มีข้อมูลใดถูกนำเข้า
								</p>
								<p class="mt-0.5 text-sm text-ink-muted">
									แก้ไฟล์ตามรายการด้านล่างแล้วเลือกไฟล์ใหม่ แถวคือเลขแถวในไฟล์ Excel
								</p>
							{:else if phase.step === 'ready'}
								<p class="mt-0.5 font-medium">
									ตรวจครบทุกแถว ไฟล์นี้จะแทนที่ {kindList(phase.replaces.map((r) => r.kind))}
								</p>
								<p class="mt-0.5 text-sm text-ink-muted">
									ตรวจตัวเลขในตารางด้านบนก่อนยืนยัน ไฟล์ต้องมีทุกรอบตรวจของชนิดนั้น ไม่ใช่เฉพาะรอบใหม่
								</p>
							{:else if phase.step === 'done'}
								<p class="mt-0.5 font-medium">นำเข้าแล้ว แทนที่ {kindList(phase.replaced)}</p>
								<p class="mt-0.5 text-sm text-ink-muted">เก็บไฟล์ต้นฉบับไว้ในประวัติการนำเข้าแล้ว</p>
							{:else if phase.step === 'failed'}
								<p class="mt-0.5 font-medium text-error">นำเข้าไม่สำเร็จ ไม่มีอะไรเปลี่ยน</p>
								<p class="mt-0.5 text-sm text-ink">{phase.message}</p>
							{/if}
						</div>
					</div>

					{#if phase.step === 'invalid'}
						<div class="border-t border-line">
							{#each bySheet as sheet (sheet.sheet)}
								<section class="border-b border-line px-4 py-3 last:border-b-0">
									<h3 class="flex items-center gap-2 text-sm">
										<!-- eslint-disable-next-line svelte/no-at-html-tags -- markup comes from markerSvg -->
										{@html markerSvg(sheet.kind, 'neutral', { size: 16 })}
										<span class="font-semibold">sheet {sheet.sheet}</span>
										<span class="tabular text-ink-subtle">
											{count.format(sheet.rows)} รายการ
										</span>
									</h3>
									<ul class="mt-2 space-y-2.5">
										{#each sheet.groups as group (groupKey(group))}
											{@const runs = rowRanges(group.rows)}
											{@const open = expanded.has(groupKey(group))}
											<li class="grid grid-cols-[minmax(0,10rem)_1fr] gap-x-4 text-sm">
												<span class="pt-px">
													<span
														class="rounded-[4px] border border-line bg-panel px-1.5 py-px text-[13px] text-ink"
													>
														{group.column}
													</span>
												</span>
												<span>
													<span class="text-ink">{group.problem}</span>
													<span class="tabular mt-0.5 block text-ink-muted">
														{group.rows.length === 1
															? 'แถว'
															: `${count.format(group.rows.length)} แถว:`}
														{(open ? runs : runs.slice(0, RANGE_CAP)).join(', ')}
														{#if runs.length > RANGE_CAP}
															<button
																type="button"
																class="ml-1 rounded px-1 font-medium text-accent-strong hover:bg-accent-tint"
																aria-expanded={open}
																onclick={() => {
																	const next = new Set(expanded);
																	if (open) next.delete(groupKey(group));
																	else next.add(groupKey(group));
																	expanded = next;
																}}
															>
																{open ? 'ย่อ' : `อีก ${count.format(runs.length - RANGE_CAP)} ช่วง`}
															</button>
														{/if}
													</span>
												</span>
											</li>
										{/each}
									</ul>
								</section>
							{/each}
						</div>
					{/if}

					{#if !busy}
						<div class="flex items-center gap-2 border-t border-line bg-panel/60 px-4 py-2.5">
							{#if phase.step === 'ready'}
								<button
									type="submit"
									formaction="?/import"
									class="rounded-md bg-accent px-3.5 py-1.5 text-sm font-medium text-white transition-colors duration-(--duration-state) hover:bg-accent-strong"
								>
									ยืนยัน แทนที่ {kindList(phase.replaces.map((r) => r.kind))}
								</button>
								<button
									type="button"
									class="rounded-md px-3 py-1.5 text-sm font-medium text-ink-muted transition-colors duration-(--duration-state) hover:bg-panel hover:text-ink"
									onclick={reset}
								>
									ยกเลิก
								</button>
							{:else if phase.step === 'done'}
								<a
									href={resolve('/')}
									class="rounded-md bg-accent px-3.5 py-1.5 text-sm font-medium text-white transition-colors duration-(--duration-state) hover:bg-accent-strong"
								>
									ดูบนแผนที่
								</a>
								<button
									type="button"
									class="rounded-md px-3 py-1.5 text-sm font-medium text-accent-strong transition-colors duration-(--duration-state) hover:bg-accent-tint"
									onclick={reset}
								>
									นำเข้าไฟล์อื่น
								</button>
							{:else}
								<label
									for="file"
									class="cursor-pointer rounded-md border border-line-strong bg-surface px-3 py-1.5 text-sm font-medium transition-colors duration-(--duration-state) hover:border-accent hover:text-accent-strong"
								>
									เลือกไฟล์ใหม่
								</label>
								<button
									type="button"
									class="rounded-md px-3 py-1.5 text-sm font-medium text-ink-muted transition-colors duration-(--duration-state) hover:text-ink"
									onclick={reset}
								>
									ปิด
								</button>
							{/if}
						</div>
					{/if}
				</div>
			{/if}
		</form>
	</section>

	<section class="mt-10" aria-labelledby="history-heading">
		<h2 id="history-heading" class="text-sm font-semibold">ประวัติการนำเข้า</h2>
		<p class="mt-0.5 text-sm text-ink-muted">จะนำเข้าไฟล์เดิมอีกครั้ง ให้ดาวน์โหลดไฟล์นั้นแล้วนำเข้าตามปกติ</p>
		{#if data.history.length === 0}
			<p
				class="mt-3 rounded-[10px] border border-line px-4 py-6 text-center text-sm text-ink-subtle"
			>
				ไม่มีข้อมูล
			</p>
		{:else}
			<div class="mt-3 overflow-hidden rounded-[10px] border border-line">
				<table class="w-full table-fixed text-sm">
					<colgroup>
						<col class="w-[10rem]" />
						<col />
						<col class="w-[7rem]" />
						<col class="w-[12.5rem]" />
						<col class="w-[7.5rem]" />
					</colgroup>
					<thead class="bg-panel text-left text-xs text-ink-muted">
						<tr>
							<th scope="col" class="py-2 pr-3 pl-4 font-medium">วันเวลา</th>
							<th scope="col" class="px-3 py-2 font-medium">ไฟล์</th>
							<th scope="col" class="px-3 py-2 font-medium">แทนที่</th>
							<th scope="col" class="px-3 py-2 font-medium">ผู้นำเข้า</th>
							<th scope="col" class="py-2 pr-4 pl-3"><span class="sr-only">ดาวน์โหลด</span></th>
						</tr>
					</thead>
					<tbody>
						{#each data.history as record (record.id)}
							<tr class="border-t border-line">
								<td class="tabular py-2.5 pr-3 pl-4 whitespace-nowrap">
									{formatThaiDateTime(new Date(record.importedAt))}
								</td>
								<td class="truncate px-3 py-2.5" title={record.fileName}>{record.fileName}</td>
								<td class="px-3 py-2.5">
									<span class="flex items-center gap-1.5" title={kindList(record.kinds)}>
										{#each record.kinds as kind (kind)}
											<span class="flex" aria-label={KIND_META[kind].label} role="img">
												<!-- eslint-disable-next-line svelte/no-at-html-tags -- markup comes from markerSvg -->
												{@html markerSvg(kind, 'neutral', { size: 16 })}
											</span>
										{/each}
									</span>
								</td>
								<td class="truncate px-3 py-2.5 text-ink-muted" title={record.importedBy}>
									{record.importedBy}
								</td>
								<td class="py-1.5 pr-3 pl-3 text-right">
									<!-- eslint-disable svelte/no-navigation-without-resolve -- a +server download route -->
									<a
										href="/admin/import/{record.id}"
										download={record.fileName}
										class="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-sm font-medium text-accent-strong transition-colors duration-(--duration-state) hover:bg-accent-tint"
									>
										<Icon icon={Download} size={14} />
										ดาวน์โหลด
									</a>
									<!-- eslint-enable svelte/no-navigation-without-resolve -->
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{/if}
	</section>
</div>

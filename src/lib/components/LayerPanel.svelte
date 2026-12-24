<script lang="ts">
	import type { Thresholds } from '$lib/config';
	import { DATA_KINDS, type DataKind } from '$lib/domain/model';
	import { KIND_META, markerSvg } from '$lib/ui/meta';
	import { thresholdText } from '$lib/ui/thresholds';

	interface Props {
		layers: Record<DataKind, boolean>;
		showEmptySites: boolean;
		thresholds: Thresholds;
		ontoggle: (kind: DataKind, on: boolean) => void;
		ontoggleempty: (on: boolean) => void;
	}

	let { layers, showEmptySites, thresholds, ontoggle, ontoggleempty }: Props = $props();

	const colourKey = [
		{ swatch: 'bg-status-red', label: 'เกินเกณฑ์ · พบ' },
		{ swatch: 'bg-status-yellow', label: 'ต้องตรวจ inorganic' },
		{ swatch: 'bg-status-green', label: 'ไม่เกินเกณฑ์ · ตรวจแล้วไม่พบ' }
	];
</script>

<section aria-labelledby="layers-heading" class="rounded-[10px] border border-line bg-surface">
	<div class="px-4 pt-3 pb-2">
		<h2 id="layers-heading" class="mb-1.5 text-sm font-semibold">ชั้นข้อมูล</h2>
		<ul class="grid grid-cols-2 gap-x-3">
			{#each DATA_KINDS as kind (kind)}
				<li class="last:odd:col-span-2">
					<label class="flex h-9 cursor-pointer items-center gap-2.5 text-sm">
						<input
							type="checkbox"
							class="checkbox checkbox-sm checkbox-primary"
							checked={layers[kind]}
							onchange={(e) => ontoggle(kind, e.currentTarget.checked)}
						/>
						<!-- eslint-disable-next-line svelte/no-at-html-tags -- markup comes from markerSvg, never from data -->
						{@html markerSvg(kind, 'neutral', { size: 18 })}
						{KIND_META[kind].label}
					</label>
				</li>
			{/each}
		</ul>
		<label
			class="mt-1 flex min-h-9 cursor-pointer items-center gap-2.5 border-t border-line pt-1.5 text-sm"
		>
			<input
				type="checkbox"
				class="toggle toggle-primary toggle-sm"
				checked={showEmptySites}
				onchange={(e) => ontoggleempty(e.currentTarget.checked)}
			/>
			แสดงจุดที่ไม่มีผลในช่วง
		</label>
	</div>

	<div class="border-t border-line px-4 pt-2.5 pb-3">
		<h3 class="sr-only">คำอธิบายสัญลักษณ์</h3>
		<ul class="grid gap-1 text-[13px] text-ink-muted">
			{#each colourKey as key (key.label)}
				<li class="flex items-center gap-2">
					<span class="h-2 w-4 shrink-0 rounded-full border border-marker-edge/70 {key.swatch}"
					></span>
					{key.label}
				</li>
			{/each}
			<li class="flex items-center gap-2">
				<span class="h-2 w-4 shrink-0 rounded-full border-2 border-status-grey"></span>
				ขอบเทา ไม่มีสี: จุดที่ไม่มีผลในช่วง
			</li>
		</ul>

		<details class="group mt-2">
			<summary
				class="flex cursor-pointer list-none items-center gap-1.5 rounded text-[13px] font-medium text-accent-strong [&::-webkit-details-marker]:hidden"
			>
				<svg
					width="12"
					height="12"
					viewBox="0 0 12 12"
					aria-hidden="true"
					class="transition-transform duration-(--duration-state) group-open:rotate-90"
				>
					<path
						d="M4 2.5 7.5 6 4 9.5"
						fill="none"
						stroke="currentColor"
						stroke-width="1.6"
						stroke-linecap="round"
						stroke-linejoin="round"
					/>
				</svg>
				เกณฑ์ที่ใช้ตัดสินและที่มา
			</summary>
			<ul class="mt-2 grid gap-0.5 text-xs leading-relaxed text-ink-muted">
				<li>ตรวจไม่พบ นับว่าไม่เกินเกณฑ์ แสดงสีเขียว</li>
				<li>หมู่บ้านที่ยังไม่ได้ตรวจในช่วงนี้ ไม่แสดงบนแผนที่ ดูได้ในรายการ</li>
				<li>ค่าที่เท่ากับเกณฑ์พอดีนับว่าเกินเกณฑ์</li>
			</ul>
			<dl class="mt-2.5 grid gap-2.5 border-t border-line pt-2.5 text-xs leading-relaxed">
				{#each DATA_KINDS as kind (kind)}
					{@const text = thresholdText(kind, thresholds)}
					<div>
						<dt class="flex items-center gap-1.5 font-medium text-ink">
							<!-- eslint-disable-next-line svelte/no-at-html-tags -- markup comes from markerSvg -->
							{@html markerSvg(kind, 'neutral', { size: 15 })}
							{KIND_META[kind].label}
						</dt>
						<dd class="text-ink-muted">{text.rule}</dd>
						{#if text.caveat}<dd class="text-ink-muted">{text.caveat}</dd>{/if}
						<dd class="text-ink-subtle">ที่มา: {text.source}</dd>
					</div>
				{/each}
			</dl>
		</details>
	</div>
</section>

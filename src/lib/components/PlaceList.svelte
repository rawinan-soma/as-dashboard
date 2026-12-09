<script lang="ts" module>
	/** A list shows nothing, its worst rows, or every row. */
	export type ListView = 'collapsed' | 'top' | 'all';

	export const LIST_CAP = 5;
</script>

<script lang="ts">
	import type { Thresholds } from '$lib/config';
	import { formatThaiDate } from '$lib/domain/dates';
	import { placeKey, type DataKind, type PlaceKey } from '$lib/domain/model';
	import type { Judged } from '$lib/status/judge';
	import { KIND_META, KIND_STATUSES, STATUS_META, markerSvg } from '$lib/ui/meta';
	import { decisiveValueText } from '$lib/ui/values';

	interface Props {
		kind: DataKind;
		/** Already ordered worst first. */
		entries: Judged[];
		thresholds: Thresholds;
		selectedKey: PlaceKey | null;
		view: ListView;
		onview: (view: ListView) => void;
		onselect: (key: PlaceKey) => void;
	}

	let { kind, entries, thresholds, selectedKey, view, onview, onselect }: Props = $props();

	const collapsed = $derived(view === 'collapsed');
	const shown = $derived(view === 'all' ? entries : entries.slice(0, LIST_CAP));

	const counts = $derived(
		KIND_STATUSES[kind]
			.map((status) => ({
				status,
				count: entries.filter((e) => e.judgement.status === status).length
			}))
			.filter((c) => c.count > 0)
	);

	const listId = $derived(`list-${kind}`);
</script>

<!-- display:contents lets the heading stick across the whole list scroller, not just this section. -->
<section class="contents">
	<!-- The panel-grey heading fills the card's rounded corners while rows scroll under it.
	     The 1px shadow covers a row of pixels Chromium leaves above a heading stuck at the top. -->
	<h2
		data-stick
		class="sticky top-(--stick-top) bottom-(--stick-bottom) z-10 mt-3 bg-panel shadow-[0_-1px_0_var(--color-panel)]"
	>
		<button
			type="button"
			class="flex w-full items-start gap-2.5 border border-line bg-surface px-4 py-2 text-left transition-colors duration-(--duration-state) hover:bg-[color-mix(in_oklab,var(--color-panel)_60%,var(--color-surface))] {collapsed
				? 'rounded-[10px]'
				: 'rounded-t-[10px]'}"
			aria-expanded={!collapsed}
			aria-controls={listId}
			onclick={() => onview(collapsed ? 'top' : 'collapsed')}
		>
			<svg
				width="12"
				height="12"
				viewBox="0 0 12 12"
				aria-hidden="true"
				class="mt-1.5 shrink-0 text-ink-subtle transition-transform duration-(--duration-state) {collapsed
					? ''
					: 'rotate-90'}"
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
			<span class="min-w-0 flex-1">
				<span class="flex items-center gap-2 text-sm font-semibold">
					<!-- eslint-disable-next-line svelte/no-at-html-tags -- markup comes from markerSvg -->
					{@html markerSvg(kind, 'neutral', { size: 17 })}
					{KIND_META[kind].label}
					<span class="tabular font-normal text-ink-subtle">{entries.length}</span>
				</span>
				<span class="mt-1 flex flex-wrap gap-x-3.5 gap-y-0.5 text-sm text-ink">
					{#each counts as c (c.status)}
						<span class="tabular flex items-center gap-1.5">
							<!-- eslint-disable-next-line svelte/no-at-html-tags -- markup comes from markerSvg -->
							{@html markerSvg(kind, STATUS_META[c.status].paint, { size: 17 })}
							{STATUS_META[c.status].label}
							<span class="font-semibold">{c.count}</span>
						</span>
					{/each}
				</span>
			</span>
		</button>
	</h2>

	{#if !collapsed}
		<ul id={listId} class="rounded-b-[10px] border-x border-b border-line bg-surface py-1">
			{#each shown as entry (placeKey(entry.place))}
				{@const key = placeKey(entry.place)}
				{@const meta = STATUS_META[entry.judgement.status]}
				{@const selected = key === selectedKey}
				<li>
					<button
						type="button"
						aria-pressed={selected}
						data-place-key={key}
						class="flex w-full scroll-mt-(--row-mt) scroll-mb-(--row-mb) items-start gap-2.5 px-4 py-1.5 text-left transition-colors duration-(--duration-state) hover:bg-panel aria-pressed:bg-accent-tint"
						onclick={() => onselect(key)}
					>
						<span class="mt-0.5 shrink-0">
							<!-- eslint-disable-next-line svelte/no-at-html-tags -- markup comes from markerSvg -->
							{@html markerSvg(kind, meta.paint, { size: 20 })}
						</span>
						<span class="min-w-0 flex-1">
							<span
								class="block truncate text-sm {selected
									? 'font-medium text-accent-strong'
									: 'text-ink'}"
							>
								{entry.place.name}
							</span>
							<span class="tabular block text-xs text-ink-muted">
								{meta.label}{#if 'latestDate' in entry.judgement}
									<span class="text-ink-subtle">
										{` · ${formatThaiDate(entry.judgement.latestDate)}`}
									</span>
								{/if}
							</span>
						</span>
						<span class="tabular shrink-0 pt-px text-right text-sm text-ink">
							{decisiveValueText(entry, thresholds)}
						</span>
					</button>
				</li>
			{/each}
			{#if entries.length > LIST_CAP}
				<li class="mt-0.5 border-t border-line px-2 pt-1">
					<button
						type="button"
						class="w-full rounded-md px-2 py-1.5 text-left text-sm font-medium text-accent-strong transition-colors duration-(--duration-state) hover:bg-accent-tint"
						onclick={() => onview(view === 'all' ? 'top' : 'all')}
					>
						{view === 'all' ? 'แสดงน้อยลง' : `แสดงทั้งหมด ${entries.length}`}
					</button>
				</li>
			{/if}
		</ul>
	{/if}
</section>

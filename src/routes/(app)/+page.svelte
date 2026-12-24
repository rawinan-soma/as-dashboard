<script lang="ts">
	import { tick } from 'svelte';
	import LayerPanel from '$lib/components/LayerPanel.svelte';
	import MapView, { type MapMarker } from '$lib/components/MapView.svelte';
	import PlaceHistory from '$lib/components/PlaceHistory.svelte';
	import PlaceList, { LIST_CAP, type ListView } from '$lib/components/PlaceList.svelte';
	import RangeCard from '$lib/components/RangeCard.svelte';
	import { monthOf, monthsBetween, type YearMonth } from '$lib/domain/dates';
	import {
		DATA_KINDS,
		placeKey,
		type DataKind,
		type MapData,
		type MonthRange,
		type Place,
		type PlaceKey
	} from '$lib/domain/model';
	import { judgePlace, orderWorstFirst, type Judged } from '$lib/status/judge';
	import { STATUS_META } from '$lib/ui/meta';
	import { scrollFade } from '$lib/ui/scrollFade';
	import { restack, stickyStack } from '$lib/ui/stickyStack';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const RANGE_CARD_INSET = 140;
	/** The floating panel's width plus its 12px inset from the map's left edge. */
	const PANEL_INSET = 392;

	function resultDates(place: Place) {
		return place.kind === 'village' ? place.screenings : place.samples;
	}

	function monthsOf(mapData: MapData): YearMonth[] {
		const all = [...mapData.villages, ...mapData.sites].flatMap((p) =>
			resultDates(p).map((r) => monthOf(r.date))
		);
		if (!all.length) return [];
		all.sort();
		return monthsBetween(all[0], all[all.length - 1]);
	}

	const places = $derived<Place[]>([...data.mapData.villages, ...data.mapData.sites]);
	const placeByKey = $derived(new Map(places.map((p) => [placeKey(p), p])));
	const months = $derived(monthsOf(data.mapData));
	const extent = $derived(places.map((p): [number, number] => [p.lat, p.lon]));

	const ALL_ON: Record<DataKind, boolean> = {
		village: true,
		water: true,
		water_supply: true,
		drinking_water: true,
		aquatic_animal: true,
		sediment: true,
		agricultural_produce: true
	};
	let layers = $state({ ...ALL_ON });
	let listViews = $state<Record<DataKind, ListView>>({
		village: 'top',
		water: 'top',
		water_supply: 'top',
		drinking_water: 'top',
		aquatic_animal: 'top',
		sediment: 'top',
		agricultural_produce: 'top'
	});
	let showEmptySites = $state(false);
	let chosenRange = $state<MonthRange | null>(null);
	let selectedKey = $state<PlaceKey | null>(null);
	let panelOpen = $state(true);

	const allMonths = $derived<MonthRange>(
		months.length
			? { from: months[0], to: months[months.length - 1] }
			: { from: '1970-01' as YearMonth, to: '1970-01' as YearMonth }
	);
	const range = $derived<MonthRange>(chosenRange ?? allMonths);
	const rangeIsFull = $derived(range.from === allMonths.from && range.to === allMonths.to);
	const judged = $derived(places.map((p) => judgePlace(p, range, data.thresholds)));
	const onKinds = $derived(DATA_KINDS.filter((k) => layers[k]));
	const hasResultInRange = (j: Judged) => 'latestDate' in j.judgement;
	const anyResultInRange = $derived(
		judged.some((j) => layers[j.place.kind] && hasResultInRange(j))
	);

	const lists = $derived(
		onKinds.map((kind) => ({
			kind,
			entries: orderWorstFirst(
				judged.filter(
					(j) =>
						j.place.kind === kind &&
						(j.judgement.status !== 'no_samples_in_range' || showEmptySites)
				)
			)
		}))
	);

	const markers = $derived<MapMarker[]>(
		judged
			.filter((j) => {
				if (!layers[j.place.kind]) return false;
				if (j.judgement.status === 'not_screened') return false;
				return j.judgement.status !== 'no_samples_in_range' || showEmptySites;
			})
			.map((j) => ({
				key: placeKey(j.place),
				lat: j.place.lat,
				lon: j.place.lon,
				kind: j.place.kind,
				paint: STATUS_META[j.judgement.status].paint
			}))
	);

	/** One village screening counts once; each environmental sample counts once (OQ-16). */
	const monthlyCounts = $derived.by(() => {
		const index = new Map(months.map((m, i) => [m, i]));
		const counts = months.map(() => 0);
		for (const p of places) {
			if (!layers[p.kind]) continue;
			for (const r of resultDates(p)) counts[index.get(monthOf(r.date)) ?? 0] += 1;
		}
		return counts;
	});

	const selectedPlace = $derived(selectedKey ? placeByKey.get(selectedKey) : undefined);
	const selected = $derived(
		selectedPlace ? judgePlace(selectedPlace, range, data.thresholds) : null
	);
	const selectedAt = $derived<[number, number] | null>(
		selectedPlace ? [selectedPlace.lat, selectedPlace.lon] : null
	);

	let historyDock: HTMLDivElement;
	let listScroller: HTMLDivElement;

	async function select(key: PlaceKey, from: 'map' | 'list') {
		selectedKey = key;
		panelOpen = true;
		if (from === 'map') revealInList(key);
		await tick();
		historyDock.scrollTop = 0;
		restack(listScroller);
		// The history dock grows on selection and can cover the row that was just clicked.
		listScroller
			.querySelector(`[data-place-key="${CSS.escape(key)}"]`)
			?.scrollIntoView({ block: 'nearest' });
	}

	function revealInList(key: PlaceKey) {
		for (const { kind, entries } of lists) {
			const at = entries.findIndex((e) => placeKey(e.place) === key);
			if (at < 0) continue;
			listViews[kind] = at >= LIST_CAP || listViews[kind] === 'all' ? 'all' : 'top';
			return;
		}
	}

	function toggleLayer(kind: DataKind, on: boolean) {
		layers[kind] = on;
		// OQ-45: turning off the selected place's layer clears the side panel.
		if (!on && selectedKey?.startsWith(`${kind}:`)) selectedKey = null;
	}
</script>

<div class="relative h-full overflow-hidden">
	<MapView
		tiles={data.tiles}
		{markers}
		{extent}
		{selectedAt}
		empty={onKinds.length > 0 && !anyResultInRange}
		topInset={RANGE_CARD_INSET}
		leftInset={panelOpen ? PANEL_INSET : 0}
		onselect={(key) => select(key, 'map')}
	/>

	<div class="pointer-events-none absolute inset-x-0 top-4 z-[1000] flex justify-center">
		<div
			class="pointer-events-auto transition-transform duration-200 ease-(--ease-out-quint)"
			style:transform="translateX({panelOpen ? PANEL_INSET / 2 : 0}px)"
		>
			<RangeCard
				{months}
				counts={monthlyCounts}
				{range}
				emptyInRange={!anyResultInRange}
				onchange={(r) => (chosenRange = r)}
			/>
		</div>
	</div>

	<div
		class="absolute inset-y-3 left-3 z-[1000] w-[380px] transition-transform duration-200 ease-(--ease-out-quint) {panelOpen
			? ''
			: '-translate-x-[392px]'}"
	>
		<button
			type="button"
			class="absolute top-1/2 left-full -ml-px grid h-12 w-6 -translate-y-1/2 place-items-center rounded-r-md border border-line bg-surface text-ink-subtle shadow-floating transition-colors duration-(--duration-state) hover:bg-panel hover:text-ink"
			aria-label={panelOpen ? 'ซ่อนแผงข้าง' : 'แสดงแผงข้าง'}
			aria-expanded={panelOpen}
			aria-controls="side-panel"
			onclick={() => (panelOpen = !panelOpen)}
		>
			<svg
				width="12"
				height="12"
				viewBox="0 0 12 12"
				aria-hidden="true"
				class="transition-transform duration-200 {panelOpen ? 'rotate-180' : ''}"
			>
				<path
					d="M4.5 2.5 8 6 4.5 9.5"
					fill="none"
					stroke="currentColor"
					stroke-width="1.6"
					stroke-linecap="round"
					stroke-linejoin="round"
				/>
			</svg>
		</button>
		<aside
			id="side-panel"
			class="relative flex h-full flex-col overflow-hidden rounded-xl border border-line bg-panel shadow-floating"
			aria-label="ชั้นข้อมูล รายการ และประวัติ"
			inert={!panelOpen}
		>
			<div
				bind:this={listScroller}
				{@attach stickyStack}
				class="min-h-0 flex-1 overflow-y-auto px-3"
			>
				<div class="py-3">
					<LayerPanel
						{layers}
						{showEmptySites}
						thresholds={data.thresholds}
						ontoggle={toggleLayer}
						ontoggleempty={(on) => (showEmptySites = on)}
					/>

					{#if !onKinds.length}
						<p
							class="mt-3 rounded-[10px] border border-line bg-surface px-4 py-3 text-sm text-ink-muted"
						>
							เปิดชั้นข้อมูลอย่างน้อยหนึ่งชั้นเพื่อดูรายการ
						</p>
					{:else if !anyResultInRange}
						<div class="mt-3 rounded-[10px] border border-line bg-surface px-4 py-3 text-sm">
							<p class="text-ink">ไม่มีข้อมูล</p>
							<p class="mt-0.5 text-ink-muted">
								ขยายช่วงเวลาให้กว้างขึ้น หรือ
								<button
									type="button"
									class="-mx-1 rounded px-1 font-medium text-accent-strong transition-colors duration-(--duration-state) hover:bg-accent-tint"
									onclick={() => (chosenRange = null)}
								>
									ดูทั้งหมด
								</button>
							</p>
						</div>
					{:else}
						{#each lists as list (list.kind)}
							<PlaceList
								kind={list.kind}
								entries={list.entries}
								thresholds={data.thresholds}
								{selectedKey}
								view={listViews[list.kind]}
								onview={(view) => (listViews[list.kind] = view)}
								onselect={(key) => select(key, 'list')}
							/>
						{/each}
					{/if}
				</div>
			</div>

			<div
				class="flex max-h-[66%] shrink-0 flex-col border-t border-line-strong bg-panel shadow-[0_-4px_12px_-6px_rgb(20_26_35/0.12)]"
			>
				<div
					bind:this={historyDock}
					{@attach scrollFade}
					class="scroll-fade min-h-0 overflow-y-auto p-3"
				>
					<PlaceHistory
						judged={selected}
						{range}
						{rangeIsFull}
						thresholds={data.thresholds}
						onclear={() => (selectedKey = null)}
					/>
				</div>
			</div>
		</aside>
	</div>
</div>

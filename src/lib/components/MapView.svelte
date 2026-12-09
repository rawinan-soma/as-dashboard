<script lang="ts" module>
	import type { DataKind, PlaceKey } from '$lib/domain/model';
	import type { Paint } from '$lib/ui/meta';

	export interface MapMarker {
		key: PlaceKey;
		lat: number;
		lon: number;
		kind: DataKind;
		paint: Paint;
	}
</script>

<script lang="ts">
	import 'leaflet/dist/leaflet.css';
	import type * as Leaflet from 'leaflet';
	import { onMount, untrack } from 'svelte';
	import type { TileConfig } from '$lib/config';
	import { markerSvg, selectionRingSvg } from '$lib/ui/meta';

	interface Props {
		tiles: TileConfig;
		markers: MapMarker[];
		/** Every place's position; the view fits these once, on load. */
		extent: [number, number][];
		/** Where the selected place is, drawn as a ring whether or not its marker shows. */
		selectedAt: [number, number] | null;
		empty: boolean;
		/** Space the floating range card covers at the top of the map. */
		topInset: number;
		/** Space the floating side panel covers at the left; read only when the view moves. */
		leftInset: number;
		onselect: (key: PlaceKey) => void;
	}

	let { tiles, markers, extent, selectedAt, empty, topInset, leftInset, onselect }: Props =
		$props();

	let container: HTMLDivElement;
	let leaflet = $state<{
		L: typeof Leaflet;
		map: Leaflet.Map;
		layer: Leaflet.LayerGroup;
		ring: Leaflet.LayerGroup;
	}>();

	const MARKER_SIZE = 24;
	const RING_SIZE = 38;
	/** Close enough to read the village names around a place and pull apart nearby markers. */
	const FOCUS_ZOOM = 13;

	onMount(() => {
		let disposed = false;
		let map: Leaflet.Map | undefined;
		void import('leaflet').then(({ default: L }) => {
			if (disposed) return;
			map = L.map(container, {
				zoomControl: false,
				minZoom: tiles.minZoom,
				maxZoom: tiles.maxZoom
			});
			map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
			L.control
				.zoom({ position: 'bottomright', zoomInTitle: 'ซูมเข้า', zoomOutTitle: 'ซูมออก' })
				.addTo(map);
			L.tileLayer(tiles.urlTemplate, {
				attribution: tiles.attribution,
				minZoom: tiles.minZoom,
				maxZoom: tiles.maxZoom
			}).addTo(map);
			if (extent.length) {
				map.fitBounds(L.latLngBounds(extent), {
					paddingTopLeft: [leftInset + 48, topInset + 24],
					paddingBottomRight: [48, 48],
					maxZoom: 14
				});
			} else {
				map.setView([13.75, 100.5], 6);
			}
			// The ring sits in its own pane above every marker so selecting a place never
			// changes which overlapping marker is on top (X16).
			const ringPane = map.createPane('selection');
			ringPane.style.zIndex = '650';
			ringPane.style.pointerEvents = 'none';
			leaflet = { L, map, layer: L.layerGroup().addTo(map), ring: L.layerGroup().addTo(map) };
		});
		return () => {
			disposed = true;
			map?.remove();
		};
	});

	$effect(() => {
		if (!leaflet) return;
		const { L, layer } = leaflet;
		layer.clearLayers();
		for (const m of markers) {
			L.marker([m.lat, m.lon], {
				icon: L.divIcon({
					html: markerSvg(m.kind, m.paint, { size: MARKER_SIZE }),
					className: 'place-marker',
					iconSize: [MARKER_SIZE, MARKER_SIZE],
					iconAnchor: [MARKER_SIZE / 2, MARKER_SIZE / 2]
				}),
				keyboard: false
			})
				.on('click', () => onselect(m.key))
				.addTo(layer);
		}
	});

	$effect(() => {
		if (!leaflet) return;
		const { L, map, ring } = leaflet;
		ring.clearLayers();
		if (!selectedAt) return;
		L.marker(selectedAt, {
			pane: 'selection',
			interactive: false,
			keyboard: false,
			icon: L.divIcon({
				html: selectionRingSvg(RING_SIZE),
				className: 'selection-ring',
				iconSize: [RING_SIZE, RING_SIZE],
				iconAnchor: [RING_SIZE / 2, RING_SIZE / 2]
			})
		}).addTo(ring);
		untrack(() => {
			// Zoomed out, the place comes to FOCUS_ZOOM at the centre of the map area the panel
			// and range card leave uncovered. Already that close, a place in view stays where
			// the user saw it and a hidden one is brought to that centre without a zoom change.
			map.stop();
			const size = map.getSize();
			const centre = L.point((leftInset + size.x) / 2, (topInset + size.y) / 2);
			const shift = centre.subtract(size.divideBy(2));
			if (map.getZoom() < FOCUS_ZOOM) {
				const zoom = Math.min(FOCUS_ZOOM, map.getMaxZoom());
				const target = map.unproject(map.project(selectedAt, zoom).subtract(shift), zoom);
				const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
				map.flyTo(target, zoom, { animate: !still, duration: 0.6 });
				return;
			}
			const at = map.latLngToContainerPoint(selectedAt);
			const safe = L.bounds([leftInset + 40, topInset + 24], [size.x - 40, size.y - 40]);
			if (safe.contains(at)) return;
			map.panBy(at.subtract(centre));
		});
	});
</script>

<div class="relative h-full w-full">
	<div bind:this={container} class="h-full w-full" aria-label="แผนที่"></div>
	{#if empty}
		<div
			class="pointer-events-none absolute inset-0 z-[500] grid place-items-center"
			style:padding-left="{leftInset}px"
		>
			<p
				class="rounded-lg border border-line bg-surface px-4 py-2 text-sm text-ink-muted shadow-sm"
			>
				ไม่มีข้อมูล
			</p>
		</div>
	{/if}
</div>

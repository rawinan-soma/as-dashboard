<script lang="ts">
	import { brushX, type D3BrushEvent } from 'd3-brush';
	import { pointer, select } from 'd3-selection';
	import { onMount } from 'svelte';
	import { formatThaiMonth, type YearMonth } from '$lib/domain/dates';
	import type { MonthRange } from '$lib/domain/model';
	import { stepThumb, thumbBounds, type Thumb } from '$lib/ui/rangeKeys';

	interface Props {
		months: YearMonth[];
		/** Results per month for the layers that are on. */
		counts: number[];
		range: MonthRange;
		emptyInRange: boolean;
		onchange: (range: MonthRange) => void;
	}

	let { months, counts, range, emptyInRange, onchange }: Props = $props();

	const WIDTH = 608;
	const BARS_HEIGHT = 48;
	const AXIS_HEIGHT = 18;

	const step = $derived(months.length ? WIDTH / months.length : WIDTH);
	const maxCount = $derived(Math.max(1, ...counts));
	const fromIndex = $derived(Math.max(0, months.indexOf(range.from)));
	const toIndex = $derived(Math.max(0, months.indexOf(range.to)));
	const isFull = $derived(fromIndex === 0 && toIndex === months.length - 1);
	const totalInRange = $derived(counts.slice(fromIndex, toIndex + 1).reduce((a, b) => a + b, 0));
	const yearTicks = $derived(
		months.flatMap((m, i) =>
			i === 0 || m.endsWith('-01') ? [{ i, year: Number(m.slice(0, 4)) + 543 }] : []
		)
	);

	let brushLayer = $state<SVGGElement>();
	const thumbEls: Partial<Record<Thumb, SVGGElement>> = {};
	const brush = brushX<unknown>();

	const thumbs = $derived(
		(['from', 'to'] as const).map((thumb) => {
			const index = thumb === 'from' ? fromIndex : toIndex;
			const [min, max] = thumbBounds({ from: fromIndex, to: toIndex }, thumb, months.length - 1);
			return {
				thumb,
				index,
				min,
				max,
				x: thumb === 'from' ? fromIndex * step : (toIndex + 1) * step,
				label: thumb === 'from' ? 'เดือนเริ่มต้น' : 'เดือนสิ้นสุด'
			};
		})
	);

	function onThumbKey(event: KeyboardEvent, thumb: Thumb) {
		const next = stepThumb({ from: fromIndex, to: toIndex }, thumb, event.key, months.length - 1);
		if (!next) return;
		event.preventDefault();
		emit(next.from, next.to);
	}

	function showAll() {
		onchange({ from: months[0], to: months[months.length - 1] });
		// The button disappears at full range; keep keyboard focus inside the card.
		thumbEls.from?.focus();
	}

	function snap([x0, x1]: [number, number]): [number, number] {
		const last = months.length - 1;
		const from = Math.min(last, Math.max(0, Math.round(x0 / step)));
		const to = Math.min(last, Math.max(from, Math.round(x1 / step) - 1));
		return [from, to];
	}

	function emit(from: number, to: number) {
		if (from !== fromIndex || to !== toIndex) onchange({ from: months[from], to: months[to] });
	}

	function moveBrush(from: number, to: number) {
		if (!brushLayer) return;
		select(brushLayer).call(brush.move, [from * step, (to + 1) * step]);
	}

	onMount(() => {
		const node = brushLayer;
		if (!node) return;
		brush
			.extent([
				[0, 0],
				[WIDTH, BARS_HEIGHT]
			])
			.handleSize(12)
			.on('brush', (event: D3BrushEvent<unknown>) => {
				if (!event.sourceEvent || !event.selection) return;
				emit(...snap(event.selection as [number, number]));
			})
			.on('end', (event: D3BrushEvent<unknown>) => {
				if (!event.sourceEvent) return;
				if (event.selection) {
					const [from, to] = snap(event.selection as [number, number]);
					emit(from, to);
					moveBrush(from, to);
				} else {
					// A click without a drag picks that one month.
					const [x] = pointer(event.sourceEvent, node);
					const i = Math.min(months.length - 1, Math.max(0, Math.floor(x / step)));
					emit(i, i);
					moveBrush(i, i);
				}
			});
		const layer = select(node).call(brush);
		layer.select('.overlay').attr('cursor', 'crosshair');
		layer
			.select('.selection')
			.attr('stroke-width', 1.5)
			.attr('shape-rendering', 'crispEdges')
			// A drag anywhere picks new months; the edge handles still resize the range.
			.attr('pointer-events', 'none');
		moveBrush(fromIndex, toIndex);
	});

	$effect(() => {
		if (brushLayer && months.length) moveBrush(fromIndex, toIndex);
	});

	// At full range nothing is chosen yet, so the brush stays quiet until a sub-range exists.
	$effect(() => {
		if (!brushLayer) return;
		select(brushLayer)
			.select('.selection')
			.attr('fill', isFull ? 'none' : 'var(--color-accent)')
			.attr('fill-opacity', isFull ? 0 : 0.07)
			.attr('stroke', isFull ? 'var(--color-line-strong)' : 'var(--color-accent)');
	});
</script>

<section
	aria-label="ช่วงเวลา"
	class="w-[640px] rounded-xl border border-line bg-surface/97 px-4 pt-3 pb-2.5 shadow-floating"
>
	<div class="mb-2 flex items-baseline gap-3">
		<h2 class="text-sm font-semibold">ช่วงเวลา</h2>
		{#if months.length}
			<p class="tabular text-sm text-ink" aria-live="polite">
				{formatThaiMonth(range.from)}{range.from === range.to
					? ''
					: ` – ${formatThaiMonth(range.to)}`}
				<span class="text-ink-subtle">· {emptyInRange ? 'ไม่มีข้อมูล' : `${totalInRange} ผลตรวจ`}</span>
			</p>
			{#if !isFull}
				<button
					type="button"
					class="-my-0.5 ml-auto rounded-md px-2 py-0.5 text-sm text-accent-strong transition-colors duration-(--duration-state) hover:bg-accent-tint"
					onclick={showAll}
				>
					ทั้งหมด
				</button>
			{/if}
		{/if}
	</div>

	{#if months.length}
		<svg
			width={WIDTH}
			height={BARS_HEIGHT + AXIS_HEIGHT}
			viewBox="0 0 {WIDTH} {BARS_HEIGHT + AXIS_HEIGHT}"
			class="block overflow-visible"
			role="group"
			aria-label="จำนวนผลตรวจต่อเดือน ลากหรือใช้ปุ่มลูกศรที่ตัวเลื่อนเพื่อเลือกช่วงเดือน"
		>
			<line
				x1="0"
				x2={WIDTH}
				y1={BARS_HEIGHT + 0.5}
				y2={BARS_HEIGHT + 0.5}
				stroke="var(--color-line-strong)"
			/>
			{#each counts as count, i (months[i])}
				{@const h = count === 0 ? 0 : Math.max(2, (count / maxCount) * (BARS_HEIGHT - 6))}
				<rect
					x={i * step + step * 0.14}
					y={BARS_HEIGHT - h}
					width={step * 0.72}
					height={h}
					rx="1"
					fill={!isFull && i >= fromIndex && i <= toIndex
						? 'var(--color-accent)'
						: 'var(--color-bar)'}
				/>
			{/each}
			{#each yearTicks as tick (tick.i)}
				<line
					x1={tick.i * step}
					x2={tick.i * step}
					y1={BARS_HEIGHT}
					y2={BARS_HEIGHT + 4}
					stroke="var(--color-line-strong)"
				/>
				<text
					x={tick.i * step + 3}
					y={BARS_HEIGHT + 15}
					font-size="12"
					fill="var(--color-ink-subtle)"
				>
					{tick.year}
				</text>
			{/each}
			<g bind:this={brushLayer}></g>
			{#each thumbs as t (t.thumb)}
				<g
					bind:this={thumbEls[t.thumb]}
					class="group outline-none"
					transform="translate({t.x} {BARS_HEIGHT / 2})"
					role="slider"
					tabindex="0"
					aria-label={t.label}
					aria-orientation="horizontal"
					aria-valuemin={t.min}
					aria-valuemax={t.max}
					aria-valuenow={t.index}
					aria-valuetext={formatThaiMonth(months[t.index], 'long')}
					pointer-events="none"
					onkeydown={(e) => onThumbKey(e, t.thumb)}
				>
					<rect
						x="-7"
						y="-14"
						width="14"
						height="28"
						rx="7"
						fill="var(--color-accent-tint)"
						stroke="var(--color-accent)"
						stroke-width="2"
						class="opacity-0 group-focus-visible:opacity-100"
					/>
					<rect
						x="-3"
						y="-10"
						width="6"
						height="20"
						rx="3"
						fill="var(--color-surface)"
						stroke={isFull ? 'var(--color-ink-subtle)' : 'var(--color-accent)'}
						stroke-width="1.5"
					/>
				</g>
			{/each}
		</svg>
	{:else}
		<p class="py-4 text-center text-sm text-ink-muted">ไม่มีข้อมูล</p>
	{/if}
</section>

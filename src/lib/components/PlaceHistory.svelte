<script lang="ts">
	import { scaleLinear, scaleUtc } from 'd3-scale';
	import type { Thresholds } from '$lib/config';
	import { addMonths, formatThaiDate, type IsoDate } from '$lib/domain/dates';
	import type { EnvironmentalSample, MonthRange, Place } from '$lib/domain/model';
	import {
		inRange,
		judgeSiteSample,
		reachesSedimentNoteLevel,
		SEVERITY_RANK,
		type Judged,
		type PlaceStatus
	} from '$lib/status/judge';
	import { KIND_META, STATUS_META, formatValue, markerSvg, type Paint } from '$lib/ui/meta';
	import { limitLabels, siteLimits, thresholdText } from '$lib/ui/thresholds';
	import { detailText, resultText, unitOf } from '$lib/ui/values';

	interface Props {
		judged: Judged | null;
		range: MonthRange;
		/** The range covers every month, so nothing is singled out as inside it. */
		rangeIsFull: boolean;
		thresholds: Thresholds;
		onclear: () => void;
	}

	let { judged, range, rangeIsFull, thresholds, onclear }: Props = $props();

	interface Row {
		date: IsoDate;
		inRange: boolean;
		status: PlaceStatus;
		/** Plotted value; null for a below-detection result. */
		value: number | null;
		sample?: EnvironmentalSample;
		counts?: { tested: number; high: number };
		reachesNote: boolean;
	}

	function rowsOf(place: Place): Row[] {
		if (place.kind === 'village') {
			return place.screenings.map((s) => ({
				date: s.date,
				inRange: inRange(s.date, range),
				status: s.highCount > 0 ? 'detected' : 'not_detected',
				value: s.highCount,
				counts: { tested: s.testedCount, high: s.highCount },
				reachesNote: false
			}));
		}
		return place.samples.map((sample) => ({
			date: sample.date,
			inRange: inRange(sample.date, range),
			status: judgeSiteSample(place, sample, thresholds),
			value: sample.result.type === 'value' ? sample.result.value : null,
			sample,
			reachesNote: place.kind === 'sediment' && reachesSedimentNoteLevel(sample, thresholds)
		}));
	}

	const place = $derived(judged?.place ?? null);
	const rows = $derived(place ? rowsOf(place) : []);
	/** Drawn in this order, so where results overlap on the chart the worst one shows. */
	const worstLast = $derived(
		[...rows].sort((a, b) => SEVERITY_RANK[b.status] - SEVERITY_RANK[a.status])
	);
	const newestFirst = $derived([...rows].reverse());
	const unit = $derived(place ? unitOf(place.kind, thresholds) : '');
	const text = $derived(place ? thresholdText(place.kind, thresholds) : null);
	const anyInRange = $derived(rows.some((r) => r.inRange));
	const marksRange = $derived(!rangeIsFull && anyInRange);

	const W = 324;
	const H = 156;
	const M = { top: 14, right: 10, bottom: 22, left: 40 };
	const DAY = 86_400_000;
	/** Closer than this, a line of text does not fit between two limit lines. */
	const LIMIT_LABEL_GAP = 16;

	const toTime = (d: IsoDate) => Date.parse(`${d}T00:00:00Z`);

	const chart = $derived.by(() => {
		if (!place || !rows.length) return null;
		const times = rows.map((r) => toTime(r.date));
		const [t0, t1] = [Math.min(...times), Math.max(...times)];
		const pad = t0 === t1 ? 120 * DAY : Math.max(25 * DAY, (t1 - t0) * 0.06);
		const x = scaleUtc()
			.domain([new Date(t0 - pad), new Date(t1 + pad)])
			.range([M.left, W - M.right]);
		const limits = place.kind === 'village' ? [] : siteLimits(place, thresholds);
		const maxValue = Math.max(0, ...rows.map((r) => r.value ?? 0));
		const y = scaleLinear()
			.domain([0, Math.max(maxValue, limits.at(-1)?.limit ?? 1) * 1.15])
			.nice(4)
			.range([H - M.bottom, M.top]);
		const yTop = y.domain()[1];
		const noteLevel =
			place.kind === 'sediment' && thresholds.sediment.noteLevel <= yTop
				? thresholds.sediment.noteLevel
				: null;

		const limitLines = limits.map(({ limit, label }) => ({ y: y(limit), label }));

		const peaks: { date: IsoDate; value: number }[] = [];
		for (const r of rows) {
			if (r.value === null) continue;
			const last = peaks.at(-1);
			if (last?.date === r.date) last.value = Math.max(last.value, r.value);
			else peaks.push({ date: r.date, value: r.value });
		}
		const line = peaks
			.map((p) => `${x(toTime(p.date)).toFixed(1)},${y(p.value).toFixed(1)}`)
			.join(' ');

		const bandStart = Math.max(x.range()[0], x(toTime(`${range.from}-01` as IsoDate)));
		const bandEnd = Math.min(x.range()[1], x(toTime(`${addMonths(range.to, 1)}-01` as IsoDate)));

		const years = x
			.ticks(6)
			.filter((d) => d.getUTCMonth() === 0)
			.map((d) => ({ x: x(d), label: String(d.getUTCFullYear() + 543) }));
		const yearTicks = years.length
			? years
			: [{ x: x(new Date(t0)), label: String(new Date(t0).getUTCFullYear() + 543) }];

		return {
			px: (r: Row) => x(toTime(r.date)),
			py: (r: Row) => (r.value === null ? H - M.bottom : y(r.value)),
			line,
			limitLines,
			limitLabels: limitLabels(limitLines, LIMIT_LABEL_GAP),
			noteY: noteLevel === null ? null : y(noteLevel),
			noteLevel,
			yTicks: y.ticks(3).map((v) => ({ y: y(v), label: formatValue(v) })),
			yearTicks,
			band: bandEnd > bandStart ? { x: bandStart, w: bandEnd - bandStart } : null
		};
	});

	const PAINT_FILL: Record<Paint, string> = {
		red: 'var(--color-status-red)',
		yellow: 'var(--color-status-yellow)',
		green: 'var(--color-status-green)',
		hollowGrey: 'none',
		unscreened: 'none',
		neutral: 'var(--color-surface)'
	};
	const fillOf = (r: Row) => PAINT_FILL[STATUS_META[r.status].paint];

	const STATUS_LINE: Record<PlaceStatus, string> = {
		detected: 'ผลตรวจล่าสุดในช่วง',
		not_detected: 'ผลตรวจล่าสุดในช่วง',
		exceedsLimit: 'ผลล่าสุดในช่วง',
		needsInorganicTest: 'ผลล่าสุดในช่วง',
		withinLimit: 'ผลล่าสุดในช่วง',
		not_screened: 'ยังไม่ได้ตรวจในช่วงที่เลือก',
		no_samples_in_range: 'ไม่มีผลในช่วงที่เลือก'
	};
</script>

<section
	aria-labelledby="history-heading"
	class="rounded-[10px] border border-line bg-surface"
	aria-live="polite"
>
	{#if !judged || !place || !text || !chart}
		<h2 id="history-heading" class="sr-only">ประวัติผลตรวจ</h2>
		<p class="px-4 py-2.5 text-sm text-ink-muted">เลือกจุดบนแผนที่หรือในรายการเพื่อดูประวัติ</p>
	{:else}
		{@const meta = STATUS_META[judged.judgement.status]}
		<header class="flex items-start gap-3 px-4 pt-3">
			<span class="mt-1 shrink-0">
				<!-- eslint-disable-next-line svelte/no-at-html-tags -- markup comes from markerSvg -->
				{@html markerSvg(place.kind, meta.paint, { size: 22 })}
			</span>
			<div class="min-w-0 flex-1">
				<h2 id="history-heading" class="text-base leading-snug font-semibold">{place.name}</h2>
				<p class="tabular text-xs text-ink-muted">
					{KIND_META[place.kind].label} · รหัส {place.code}
					{#if place.kind === 'village'}
						<br />{place.moo === undefined ? '' : `หมู่ ${place.moo} `}ต.{place.subdistrict} อ.{place.district}
						จ.{place.province}
					{/if}
				</p>
			</div>
			<button
				type="button"
				class="-mr-1.5 grid size-8 shrink-0 place-items-center rounded-md text-ink-subtle transition-colors duration-(--duration-state) hover:bg-panel hover:text-ink"
				aria-label="ล้างการเลือก"
				onclick={onclear}
			>
				<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
					<path
						d="M3 3l8 8M11 3l-8 8"
						stroke="currentColor"
						stroke-width="1.6"
						stroke-linecap="round"
					/>
				</svg>
			</button>
		</header>

		<p class="tabular mx-4 mt-2 text-sm">
			<span class="font-medium">{meta.label}</span>
			<span class="text-ink-muted">
				{` · ${STATUS_LINE[judged.judgement.status]}`}{#if 'latestDate' in judged.judgement}{` ${formatThaiDate(judged.judgement.latestDate)}`}{/if}
			</span>
		</p>

		<div class="mx-4 mt-1.5 rounded-md bg-panel px-2.5 py-1.5 text-xs leading-snug">
			<p class="text-ink">
				{text.rule}{#if text.caveat}<span class="text-ink-muted">{` · ${text.caveat}`}</span>{/if}
			</p>
			<p class="mt-0.5 text-ink-subtle">ที่มา: {text.source}</p>
		</div>

		<figure class="mt-2 px-2">
			<svg
				viewBox="0 0 {W} {H}"
				width="100%"
				role="img"
				aria-label="กราฟผลตรวจทุกครั้งของ {place.name}"
			>
				{#if chart.band && marksRange}
					<rect
						x={chart.band.x}
						y={M.top - 6}
						width={chart.band.w}
						height={H - M.bottom - M.top + 6}
						fill="var(--color-accent-tint)"
					/>
				{/if}
				{#each chart.yTicks as tick (tick.label)}
					<line x1={M.left} x2={W - M.right} y1={tick.y} y2={tick.y} stroke="var(--color-line)" />
					<text
						x={M.left - 6}
						y={tick.y + 4}
						text-anchor="end"
						font-size="11"
						fill="var(--color-ink-subtle)"
						class="tabular"
					>
						{tick.label}
					</text>
				{/each}
				{#each chart.yearTicks as tick (tick.label)}
					<text
						x={tick.x}
						y={H - 6}
						text-anchor="middle"
						font-size="11"
						fill="var(--color-ink-subtle)"
					>
						{tick.label}
					</text>
				{/each}
				{#if chart.noteY !== null}
					<line
						x1={M.left}
						x2={W - M.right}
						y1={chart.noteY}
						y2={chart.noteY}
						stroke="var(--color-ink-subtle)"
						stroke-dasharray="2 3"
					/>
					<text x={M.left + 4} y={chart.noteY - 4} font-size="11" fill="var(--color-ink-subtle)">
						ระดับหมายเหตุ {chart.noteLevel}
					</text>
				{/if}
				{#each chart.limitLines as line (line.label)}
					<line
						x1={M.left}
						x2={W - M.right}
						y1={line.y}
						y2={line.y}
						stroke="var(--color-ink)"
						stroke-dasharray="5 3"
						stroke-width="1.25"
					/>
				{/each}
				{#each chart.limitLabels as label (label.text)}
					<text
						x={M.left + 4}
						y={label.y - 4}
						font-size="11"
						font-weight="500"
						fill="var(--color-ink)"
					>
						{label.text}
					</text>
				{/each}
				<polyline
					points={chart.line}
					fill="none"
					stroke="var(--color-ink-subtle)"
					stroke-width="1.25"
					stroke-linejoin="round"
				/>
				{#each worstLast as r, i (i)}
					<g opacity={r.inRange || !marksRange ? 1 : 0.38}>
						{#if r.value === null}
							<circle
								cx={chart.px(r)}
								cy={chart.py(r)}
								r="4"
								fill="var(--color-surface)"
								stroke="var(--color-status-green)"
								stroke-width="2"
							/>
						{:else}
							<circle
								cx={chart.px(r)}
								cy={chart.py(r)}
								r={r.inRange || !marksRange ? 4.5 : 3.75}
								fill={fillOf(r)}
								stroke="var(--color-marker-edge)"
								stroke-width="1"
							/>
						{/if}
					</g>
				{/each}
			</svg>
			<figcaption class="px-2 text-xs leading-snug text-ink-subtle">
				{place.kind === 'village'
					? `แกนตั้ง: จำนวนคนที่ ≥ ${formatValue(thresholds.village.limit)} ${thresholds.village.unit}`
					: `แกนตั้ง: ${unit}`}{marksRange ? ' · จุดเข้ม = อยู่ในช่วงที่เลือก' : ''}{place.kind === 'village'
					? ''
					: ' · วงกลมโปร่ง = ตรวจไม่พบ'}
				{#if !anyInRange}<br />ไม่มีผลในช่วงที่เลือก แสดงประวัติทั้งหมด{/if}
			</figcaption>
		</figure>

		<div class="mt-2 px-2 pb-3">
			<table class="tabular w-full text-[13px]">
				<caption class="sr-only">
					ผลตรวจทุกวันที่ ใหม่สุดก่อน{marksRange ? ' แถวพื้นฟ้าอยู่ในช่วงที่เลือก' : ''}
				</caption>
				<thead>
					<tr class="text-left text-xs text-ink-subtle">
						<th scope="col" class="px-2 py-1 font-medium">วันที่</th>
						{#if place.kind === 'village'}
							<th scope="col" class="px-2 py-1 text-right font-medium">ตรวจ</th>
							<th scope="col" class="px-2 py-1 text-right font-medium">
								≥ {formatValue(thresholds.village.limit)}
							</th>
						{:else}
							<th scope="col" class="px-2 py-1 text-right font-medium">ผล ({unit})</th>
						{/if}
						<th scope="col" class="px-2 py-1 font-medium">สถานะ</th>
					</tr>
				</thead>
				<tbody>
					{#each newestFirst as r, i (i)}
						{@const marked = marksRange && r.inRange}
						{@const detail = r.sample && detailText(r.sample)}
						<tr class="border-t border-line align-top {marked ? 'bg-accent-tint/70' : ''}">
							<td
								class="px-2 py-1 whitespace-nowrap {r.inRange || !marksRange
									? 'text-ink'
									: 'text-ink-muted'}"
							>
								{formatThaiDate(r.date)}
							</td>
							{#if r.counts}
								<td class="px-2 py-1 text-right whitespace-nowrap">{r.counts.tested} คน</td>
								<td class="px-2 py-1 text-right whitespace-nowrap">{r.counts.high} คน</td>
							{:else if r.sample}
								<td class="px-2 py-1 text-right">
									<span class="whitespace-nowrap">{resultText(r.sample.result)}</span>
									{#if detail}
										<span class="block text-xs text-ink-muted">{detail}</span>
									{/if}
								</td>
							{/if}
							<td class="px-2 py-1">
								<span class="flex items-center gap-1.5 whitespace-nowrap">
									<span class="shrink-0">
										<!-- eslint-disable-next-line svelte/no-at-html-tags -- markup comes from markerSvg -->
										{@html markerSvg(place.kind, STATUS_META[r.status].paint, { size: 16 })}
									</span>
									{STATUS_META[r.status].label}
								</span>
							</td>
						</tr>
						{#if r.reachesNote}
							<tr class={marked ? 'bg-accent-tint/70' : ''}>
								<td colspan="3" class="px-2 pb-1.5 text-xs leading-snug text-ink-muted">
									หมายเหตุ: ถึงระดับ {formatValue(thresholds.sediment.noteLevel)} mg/kg ที่ประกาศเรียกว่าไม่ปลอดภัยต่อสัตว์หน้าดิน
								</td>
							</tr>
						{/if}
					{/each}
				</tbody>
			</table>
		</div>
	{/if}
</section>

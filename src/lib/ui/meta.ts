import { Droplet, Faucet, FishSymbol, House, Layers } from 'lucide';
import type { DataKind } from '$lib/domain/model';
import type { PlaceStatus } from '$lib/status/judge';

/** How a marker is painted. Colour carries status only; the icon carries the kind. */
export type Paint = 'red' | 'yellow' | 'green' | 'hollowGrey' | 'unscreened' | 'neutral';

type Icon = typeof House;

export const KIND_META: Record<DataKind, { label: string; icon: Icon }> = {
	village: { label: 'หมู่บ้าน', icon: House },
	water: { label: 'แหล่งน้ำ', icon: Droplet },
	water_supply: { label: 'ระบบประปา', icon: Faucet },
	aquatic_animal: { label: 'สัตว์น้ำ', icon: FishSymbol },
	sediment: { label: 'ตะกอนดิน', icon: Layers }
};

export const STATUS_META: Record<PlaceStatus, { label: string; paint: Paint }> = {
	detected: { label: 'พบ', paint: 'red' },
	not_detected: { label: 'ตรวจแล้วไม่พบ', paint: 'green' },
	not_screened: { label: 'ยังไม่ได้ตรวจ', paint: 'unscreened' },
	exceedsLimit: { label: 'เกินเกณฑ์', paint: 'red' },
	needsInorganicTest: { label: 'ต้องตรวจ inorganic', paint: 'yellow' },
	withinLimit: { label: 'ไม่เกินเกณฑ์', paint: 'green' },
	no_samples_in_range: { label: 'ไม่มีผลในช่วง', paint: 'hollowGrey' }
};

/** The statuses each kind can take, worst first; drives list headings. */
export const KIND_STATUSES: Record<DataKind, readonly PlaceStatus[]> = {
	village: ['detected', 'not_detected', 'not_screened'],
	water: ['exceedsLimit', 'withinLimit', 'no_samples_in_range'],
	water_supply: ['exceedsLimit', 'withinLimit', 'no_samples_in_range'],
	aquatic_animal: ['exceedsLimit', 'needsInorganicTest', 'withinLimit', 'no_samples_in_range'],
	sediment: ['exceedsLimit', 'withinLimit', 'no_samples_in_range']
};

/** `ring` is the pin's disc; `neutral` has none, since a bare type icon names a kind, not a place. */
const PAINT_STYLE: Record<
	Paint,
	{ ink: string; ring?: { fill: string; stroke: string; width: number; dash?: string } }
> = {
	red: {
		ink: '#fff',
		ring: { fill: 'var(--color-status-red)', stroke: 'var(--color-marker-edge)', width: 1.25 }
	},
	// White on this yellow is 1.7:1; the dark edge colour is 9.8:1.
	yellow: {
		ink: 'var(--color-marker-edge)',
		ring: { fill: 'var(--color-status-yellow)', stroke: 'var(--color-marker-edge)', width: 1.25 }
	},
	green: {
		ink: '#fff',
		ring: { fill: 'var(--color-status-green)', stroke: 'var(--color-marker-edge)', width: 1.25 }
	},
	// Filled white, not transparent, so the grey icon never sits on basemap colour.
	hollowGrey: {
		ink: 'var(--color-status-grey)',
		ring: { fill: '#fff', stroke: 'var(--color-status-grey)', width: 2 }
	},
	unscreened: {
		ink: 'var(--color-ink-muted)',
		ring: { fill: '#fff', stroke: 'var(--color-ink-muted)', width: 1.25, dash: '3 2.25' }
	},
	neutral: { ink: 'var(--color-ink-muted)' }
};

const PIN = 24;
const ICON_IN_PIN = 15;
const LUCIDE_GRID = 24;

function iconMarkup(icon: Icon): string {
	return icon
		.map(
			([tag, attrs]) =>
				`<${tag} ${Object.entries(attrs)
					.map(([k, v]) => `${k}="${v}"`)
					.join(' ')}/>`
		)
		.join('');
}

/** Inline SVG shared by the map's divIcons, the lists, the layer switches and the history. */
export function markerSvg(
	kind: DataKind,
	paint: Paint,
	{ size = 16 }: { size?: number } = {}
): string {
	const p = PAINT_STYLE[paint];
	const r = p.ring;
	const iconSize = r ? ICON_IN_PIN : PIN;
	const disc = r
		? `<circle r="${PIN / 2 - r.width / 2}" fill="${r.fill}" stroke="${r.stroke}" stroke-width="${r.width}"${r.dash ? ` stroke-dasharray="${r.dash}"` : ''}/>`
		: '';
	return (
		`<svg width="${size}" height="${size}" viewBox="${-PIN / 2} ${-PIN / 2} ${PIN} ${PIN}" aria-hidden="true" focusable="false">` +
		disc +
		`<g transform="scale(${iconSize / LUCIDE_GRID}) translate(${-LUCIDE_GRID / 2} ${-LUCIDE_GRID / 2})" fill="none" stroke="${p.ink}" stroke-width="${r ? 2.5 : 2}" stroke-linecap="round" stroke-linejoin="round">` +
		`${iconMarkup(KIND_META[kind].icon)}</g></svg>`
	);
}

/** The selection ring drawn over a map pin; at 38px its halo clears a 24px pin by 1px. */
export function selectionRingSvg(size: number): string {
	return (
		`<svg width="${size}" height="${size}" viewBox="-15 -15 30 30" aria-hidden="true" focusable="false">` +
		'<circle r="12.5" fill="none" stroke="#fff" stroke-width="4.5"/>' +
		'<circle r="12.5" fill="none" stroke="var(--color-accent)" stroke-width="2.5"/></svg>'
	);
}

const valueFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 4 });

export function formatValue(value: number): string {
	return valueFormat.format(value);
}

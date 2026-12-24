import { Droplet, Faucet, FishSymbol, GlassWater, House, Layers, Wheat } from 'lucide';
import type { DataKind } from '$lib/domain/model';
import type { PlaceStatus } from '$lib/status/judge';

/** How a marker is painted. Colour carries status only; the icon carries the kind. */
export type Paint = 'red' | 'yellow' | 'green' | 'hollowGrey' | 'unscreened' | 'neutral';

type Icon = typeof House;

/** How an icon is drawn inside a pin: its size in pin units and its stroke in icon units. */
interface PinIcon {
	size: number;
	stroke: number;
}

const PIN_ICON: PinIcon = { size: 15, stroke: 2.5 };

export const KIND_META: Record<DataKind, { label: string; icon: Icon; pinIcon?: PinIcon }> = {
	village: { label: 'หมู่บ้าน', icon: House },
	water: { label: 'แหล่งน้ำ', icon: Droplet },
	// The faucet has more detail than the other icons; at their stroke it blurs into a blob at 24px.
	water_supply: { label: 'ระบบประปา', icon: Faucet, pinIcon: { size: 17, stroke: 1.75 } },
	drinking_water: { label: 'น้ำดื่ม', icon: GlassWater },
	aquatic_animal: { label: 'สัตว์น้ำ', icon: FishSymbol },
	sediment: { label: 'ตะกอนดิน', icon: Layers },
	// The wheat's grains also merge at the other icons' stroke, and any larger its tip meets the ring.
	agricultural_produce: {
		label: 'ผลิตผลทางการเกษตร',
		icon: Wheat,
		pinIcon: { size: 16, stroke: 1.75 }
	}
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
	drinking_water: ['exceedsLimit', 'withinLimit', 'no_samples_in_range'],
	aquatic_animal: ['exceedsLimit', 'needsInorganicTest', 'withinLimit', 'no_samples_in_range'],
	sediment: ['exceedsLimit', 'withinLimit', 'no_samples_in_range'],
	agricultural_produce: ['exceedsLimit', 'needsInorganicTest', 'withinLimit', 'no_samples_in_range']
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
	const { icon, pinIcon = PIN_ICON } = KIND_META[kind];
	const { size: iconSize, stroke } = r ? pinIcon : { size: PIN, stroke: 2 };
	const disc = r
		? `<circle r="${PIN / 2 - r.width / 2}" fill="${r.fill}" stroke="${r.stroke}" stroke-width="${r.width}"${r.dash ? ` stroke-dasharray="${r.dash}"` : ''}/>`
		: '';
	return (
		`<svg width="${size}" height="${size}" viewBox="${-PIN / 2} ${-PIN / 2} ${PIN} ${PIN}" aria-hidden="true" focusable="false">` +
		disc +
		`<g transform="scale(${iconSize / LUCIDE_GRID}) translate(${-LUCIDE_GRID / 2} ${-LUCIDE_GRID / 2})" fill="none" stroke="${p.ink}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round">` +
		`${iconMarkup(icon)}</g></svg>`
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

import type { ArsenicForm } from './domain/model';

interface ThresholdBase {
	/** A result at or above this value reaches the threshold (FR-15: equal counts as exceeding). */
	limit: number;
	unit: string;
	/** The announcement the threshold comes from; null when no official document exists. */
	source: string | null;
}

export interface Thresholds {
	village: ThresholdBase & { source: null };
	water: ThresholdBase;
	water_supply: ThresholdBase;
	drinking_water: ThresholdBase;
	aquatic_animal: ThresholdBase & { appliesTo: ArsenicForm };
	sediment: ThresholdBase & { noteLevel: number };
}

export interface TileConfig {
	urlTemplate: string;
	attribution: string;
	minZoom: number;
	maxZoom: number;
}

export interface AppConfig {
	thresholds: Thresholds;
	tiles: TileConfig;
}

export const appConfig: AppConfig = {
	thresholds: {
		village: { limit: 100, unit: 'mcg/L', source: null },
		water: {
			limit: 0.01,
			unit: 'mg/L',
			source:
				'ประกาศคณะกรรมการสิ่งแวดล้อมแห่งชาติ ฉบับที่ 8 (พ.ศ. 2537) สำหรับน้ำผิวดิน และฉบับที่ 20 (พ.ศ. 2543) สำหรับน้ำใต้ดิน'
		},
		water_supply: {
			limit: 0.01,
			unit: 'mg/L',
			source: 'ประกาศกรมอนามัย เรื่อง เกณฑ์คุณภาพน้ำประปาดื่มได้ กรมอนามัย พ.ศ. 2569'
		},
		// The announcement covers water in sealed containers; its limit is used for all น้ำดื่ม (#64).
		drinking_water: {
			limit: 0.01,
			unit: 'mg/L',
			source: 'ประกาศกระทรวงสาธารณสุข (ฉบับที่ 462) พ.ศ. 2568 เรื่อง น้ำบริโภคในภาชนะบรรจุที่ปิดสนิท'
		},
		aquatic_animal: {
			limit: 2,
			unit: 'mg/kg',
			appliesTo: 'inorganic',
			source: 'ประกาศกระทรวงสาธารณสุข (ฉบับที่ 414) พ.ศ. 2563 เรื่อง มาตรฐานอาหารที่มีสารปนเปื้อน'
		},
		sediment: {
			limit: 10,
			noteLevel: 33,
			unit: 'mg/kg น้ำหนักแห้ง',
			source: 'ประกาศคณะกรรมการสิ่งแวดล้อมแห่งชาติ เรื่อง กำหนดมาตรฐานคุณภาพตะกอนดินในแหล่งน้ำผิวดิน พ.ศ. 2565'
		}
	},
	tiles: {
		urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
		attribution:
			'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
		minZoom: 5,
		maxZoom: 18
	}
};

/** Throws on a value the app must refuse to start with (NFR-12). */
export function assertValidConfig(config: AppConfig): void {
	const problems: string[] = [];
	for (const [kind, t] of Object.entries(config.thresholds)) {
		if (!(Number.isFinite(t.limit) && t.limit > 0)) problems.push(`${kind}.limit must be > 0`);
		if (!t.unit) problems.push(`${kind}.unit is empty`);
	}
	const { sediment, tiles } = { ...config.thresholds, tiles: config.tiles };
	if (!(sediment.noteLevel > sediment.limit)) problems.push('sediment.noteLevel must exceed limit');
	if (!['{z}', '{x}', '{y}'].every((p) => tiles.urlTemplate.includes(p))) {
		problems.push('tiles.urlTemplate needs {z}, {x} and {y}');
	}
	if (!tiles.attribution) problems.push('tiles.attribution is empty');
	if (!(tiles.minZoom >= 0 && tiles.minZoom <= tiles.maxZoom)) {
		problems.push('tiles zoom range is invalid');
	}
	if (problems.length) throw new Error(`Invalid configuration: ${problems.join('; ')}`);
}

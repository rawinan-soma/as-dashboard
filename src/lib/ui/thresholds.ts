import type { Thresholds } from '$lib/config';
import type { DataKind } from '$lib/domain/model';
import { formatValue } from './meta';

export interface ThresholdText {
	/** What the threshold decides, in glossary words. */
	rule: string;
	/** The announcement, or why there is none. */
	source: string;
	caveat?: string;
}

export function thresholdText(kind: DataKind, t: Thresholds): ThresholdText {
	switch (kind) {
		case 'village':
			return {
				rule: `พบ เมื่อมีคนที่ total arsenic ในปัสสาวะ ≥ ${formatValue(t.village.limit)} ${t.village.unit} อย่างน้อย 1 คน`,
				source: 'ไม่มีประกาศทางการรองรับ',
				caveat: 'เป็นค่าคัดกรอง ไม่ใช่การวินิจฉัย'
			};
		case 'water':
		case 'water_supply':
		case 'drinking_water':
			return {
				rule: `เกินเกณฑ์ เมื่อ ≥ ${formatValue(t[kind].limit)} ${t[kind].unit}`,
				source: t[kind].source ?? ''
			};
		case 'aquatic_animal':
			return {
				rule: `เกินเกณฑ์ เมื่อ inorganic ≥ ${formatValue(t.aquatic_animal.limit)} ${t.aquatic_animal.unit} · ผล total ≥ ${formatValue(t.aquatic_animal.limit)} ${t.aquatic_animal.unit} ต้องตรวจ inorganic`,
				source: t.aquatic_animal.source ?? ''
			};
		case 'sediment':
			return {
				rule: `เกินเกณฑ์ เมื่อ ≥ ${formatValue(t.sediment.limit)} ${t.sediment.unit}`,
				source: t.sediment.source ?? '',
				caveat: 'เกณฑ์นี้คุ้มครองสัตว์หน้าดิน ไม่ใช่เกณฑ์สุขภาพคน'
			};
	}
}

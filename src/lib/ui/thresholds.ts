import type { Thresholds } from '$lib/config';
import {
	PRODUCE_GROUPS,
	PRODUCE_GROUP_LABEL,
	type DataKind,
	type SamplingSite
} from '$lib/domain/model';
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
		case 'agricultural_produce': {
			const { groups, unit, source } = t.agricultural_produce;
			const limits = PRODUCE_GROUPS.map((group) => {
				const { limit, appliesTo } = groups[group];
				return `${PRODUCE_GROUP_LABEL[group]} ${appliesTo} ≥ ${formatValue(limit)} ${unit}`;
			});
			return {
				rule: `เกินเกณฑ์ เมื่อ ${limits.join(' · ')} · ผล total ของข้าวที่ถึงเกณฑ์ของกลุ่ม ต้องตรวจ inorganic`,
				source: source ?? ''
			};
		}
	}
}

/** The limits a site's results are judged by, lowest first, as its history chart draws them. */
export function siteLimits(site: SamplingSite, t: Thresholds): { limit: number; label: string }[] {
	if (site.kind !== 'agricultural_produce') {
		const { limit } = t[site.kind];
		return [{ limit, label: formatValue(limit) }];
	}
	const present = new Set(site.samples.map((sample) => sample.produceGroup));
	return PRODUCE_GROUPS.filter((group) => present.has(group))
		.map((group) => {
			const { limit } = t.agricultural_produce.groups[group];
			return { limit, label: `${PRODUCE_GROUP_LABEL[group]} ${formatValue(limit)}` };
		})
		.sort((a, b) => a.limit - b.limit);
}

/**
 * One label above each limit line, highest y (lowest limit) first. Where the next line is too
 * close for text to fit between the two, one label above the upper line names both.
 */
export function limitLabels(
	lines: readonly { y: number; label: string }[],
	minGap: number
): { y: number; text: string }[] {
	const labels: { y: number; text: string }[] = [];
	for (const { y, label } of lines) {
		const below = labels.at(-1);
		if (below && below.y - y < minGap) {
			labels[labels.length - 1] = { y, text: `${below.text} · ${label}` };
		} else {
			labels.push({ y, text: `เกณฑ์ ${label}` });
		}
	}
	return labels;
}

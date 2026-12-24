import type { Thresholds } from '$lib/config';
import {
	PRODUCE_GROUP_LABEL,
	type DataKind,
	type EnvironmentalSample,
	type SampleResult
} from '$lib/domain/model';
import { judgeSiteSample, type Judged } from '$lib/status/judge';
import { formatValue } from './meta';

export function unitOf(kind: DataKind, t: Thresholds): string {
	return t[kind].unit;
}

/** A table cell value: the number alone (the column carries the unit), or the words ตรวจไม่พบ. */
export function resultText(result: SampleResult): string {
	return result.type === 'belowDetection' ? 'ตรวจไม่พบ' : formatValue(result.value);
}

/** What a sample is, for the types that record it: the animal and its tissue, or the crop. */
export function detailText(sample: EnvironmentalSample): string | null {
	if (sample.species) return `${sample.species} · ${sample.tissue} · ${sample.arsenicForm}`;
	if (sample.produceGroup) {
		return `${PRODUCE_GROUP_LABEL[sample.produceGroup]} · ${sample.produceName} · ${sample.arsenicForm}`;
	}
	return null;
}

/** The value behind a place's status: the highest result among the samples that set it. */
export function decisiveValueText(judged: Judged, t: Thresholds): string {
	const { place, judgement } = judged;
	if (!('latestDate' in judgement)) return '';
	if ('screening' in judgement) {
		return `${judgement.screening.highCount}/${judgement.screening.testedCount} คน`;
	}
	if (place.kind === 'village') return '';
	const samples: readonly EnvironmentalSample[] = judgement.latestSamples;
	const deciding = samples.filter((s) => judgeSiteSample(place, s, t) === judgement.status);
	const values = deciding.flatMap((s) => (s.result.type === 'value' ? [s.result.value] : []));
	const unit = unitOf(place.kind, t);
	return values.length ? `${formatValue(Math.max(...values))} ${unit}` : 'ตรวจไม่พบ';
}

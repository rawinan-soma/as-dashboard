import type { FormLimit, Thresholds } from '$lib/config';
import { monthOf, type IsoDate } from '$lib/domain/dates';
import type {
	ArsenicForm,
	EnvironmentalSample,
	MonthRange,
	NonEmptyArray,
	Place,
	SampleMedium,
	SampleOf,
	SampleResult,
	SamplingSite,
	Village,
	VillageScreening
} from '$lib/domain/model';

export type VillageStatus = 'detected' | 'not_detected' | 'not_screened';
export type SampleStatus = 'exceedsLimit' | 'needsInorganicTest' | 'withinLimit';
export type SiteStatus = SampleStatus | 'no_samples_in_range';
export type PlaceStatus = VillageStatus | SiteStatus;

/** Lower is worse. Ranks compare only within one kind's list; never across kinds (FR-19). */
export const SEVERITY_RANK: Record<PlaceStatus, number> = {
	detected: 0,
	not_detected: 1,
	not_screened: 2,
	exceedsLimit: 0,
	needsInorganicTest: 1,
	withinLimit: 2,
	no_samples_in_range: 3
};

export type VillageJudgement =
	| { status: 'not_screened' }
	| { status: 'detected' | 'not_detected'; latestDate: IsoDate; screening: VillageScreening };

export type SiteJudgement<M extends SampleMedium = SampleMedium> =
	| { status: 'no_samples_in_range' }
	| { status: SampleStatus; latestDate: IsoDate; latestSamples: NonEmptyArray<SampleOf<M>> };

export type Judged =
	| { place: Village; judgement: VillageJudgement }
	| { place: SamplingSite; judgement: SiteJudgement };

export function inRange(date: IsoDate, range: MonthRange): boolean {
	const month = monthOf(date);
	return month >= range.from && month <= range.to;
}

function reaches(result: SampleResult, level: number): boolean {
	return result.type === 'value' && result.value >= level;
}

/** A high total result cannot be called exceeding while the limit is for inorganic arsenic. */
function judgeByForm(
	{ result, arsenicForm }: { result: SampleResult; arsenicForm: ArsenicForm },
	{ limit, appliesTo }: FormLimit
): SampleStatus {
	if (!reaches(result, limit)) return 'withinLimit';
	return arsenicForm === appliesTo ? 'exceedsLimit' : 'needsInorganicTest';
}

type SampleRule<M extends SampleMedium> = (sample: SampleOf<M>, t: Thresholds) => SampleStatus;

const SAMPLE_RULES: { [M in SampleMedium]: SampleRule<M> } = {
	water: (s, t) => (reaches(s.result, t.water.limit) ? 'exceedsLimit' : 'withinLimit'),
	water_supply: (s, t) =>
		reaches(s.result, t.water_supply.limit) ? 'exceedsLimit' : 'withinLimit',
	drinking_water: (s, t) =>
		reaches(s.result, t.drinking_water.limit) ? 'exceedsLimit' : 'withinLimit',
	sediment: (s, t) => (reaches(s.result, t.sediment.limit) ? 'exceedsLimit' : 'withinLimit'),
	aquatic_animal: (s, t) => judgeByForm(s, t.aquatic_animal),
	agricultural_produce: (s, t) => judgeByForm(s, t.agricultural_produce.groups[s.produceGroup])
};

/** FR-15. A below-detection result has no value, so it never reaches a limit. */
export function judgeSample<M extends SampleMedium>(
	medium: M,
	sample: SampleOf<M>,
	thresholds: Thresholds
): SampleStatus {
	return (SAMPLE_RULES[medium] as SampleRule<M>)(sample, thresholds);
}

/** Judges one sample of a site; the site's kind picks the rule. */
export function judgeSiteSample(
	site: SamplingSite,
	sample: EnvironmentalSample,
	thresholds: Thresholds
): SampleStatus {
	return (SAMPLE_RULES[site.kind] as SampleRule<SampleMedium>)(sample, thresholds);
}

/** The sediment 33 mg/kg level is a side-panel note, not a status (OQ-06). */
export function reachesSedimentNoteLevel(
	sample: EnvironmentalSample,
	thresholds: Thresholds
): boolean {
	return reaches(sample.result, thresholds.sediment.noteLevel);
}

function latestDate<T extends { date: IsoDate }>(items: readonly T[]): IsoDate | undefined {
	let latest: IsoDate | undefined;
	for (const item of items) if (latest === undefined || item.date > latest) latest = item.date;
	return latest;
}

function worst(statuses: readonly SampleStatus[]): SampleStatus {
	return statuses.reduce((a, b) => (SEVERITY_RANK[b] < SEVERITY_RANK[a] ? b : a));
}

/** FR-16: the worst sample of the latest collection date in the range. */
export function judgeSite<M extends SampleMedium>(
	site: { kind: M; samples: readonly SampleOf<M>[] },
	range: MonthRange,
	thresholds: Thresholds
): SiteJudgement<M> {
	const inside = site.samples.filter((s) => inRange(s.date, range));
	const date = latestDate(inside);
	if (date === undefined) return { status: 'no_samples_in_range' };
	const latestSamples = inside.filter((s) => s.date === date) as [SampleOf<M>, ...SampleOf<M>[]];
	return {
		status: worst(latestSamples.map((s) => judgeSample(site.kind, s, thresholds))),
		latestDate: date,
		latestSamples
	};
}

/** FR-14: only the latest screening date in the range decides. */
export function judgeVillage(village: Village, range: MonthRange): VillageJudgement {
	let screening: VillageScreening | undefined;
	for (const s of village.screenings) {
		if (inRange(s.date, range) && (!screening || s.date > screening.date)) screening = s;
	}
	if (!screening) return { status: 'not_screened' };
	return {
		status: screening.highCount > 0 ? 'detected' : 'not_detected',
		latestDate: screening.date,
		screening
	};
}

export function judgePlace(place: Place, range: MonthRange, thresholds: Thresholds): Judged {
	return place.kind === 'village'
		? { place, judgement: judgeVillage(place, range) }
		: { place, judgement: judgeSite(place, range, thresholds) as SiteJudgement };
}

const byThaiName = new Intl.Collator('th');

/** FR-19 and OQ-25: worst status first, then newest latest date first, then by name. */
export function orderWorstFirst<T extends Judged>(items: readonly T[]): T[] {
	const dateOf = (j: Judged['judgement']) => ('latestDate' in j ? j.latestDate : '');
	return [...items].sort(
		(a, b) =>
			SEVERITY_RANK[a.judgement.status] - SEVERITY_RANK[b.judgement.status] ||
			dateOf(b.judgement).localeCompare(dateOf(a.judgement)) ||
			byThaiName.compare(a.place.name, b.place.name)
	);
}

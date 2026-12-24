import type { IsoDate, YearMonth } from './dates';

export const SAMPLE_MEDIA = [
	'water',
	'water_supply',
	'drinking_water',
	'aquatic_animal',
	'sediment',
	'agricultural_produce'
] as const;
export type SampleMedium = (typeof SAMPLE_MEDIA)[number];

export const DATA_KINDS = ['village', ...SAMPLE_MEDIA] as const;
export type DataKind = (typeof DATA_KINDS)[number];

export type NonEmptyArray<T> = readonly [T, ...T[]];

export interface VillageScreening {
	date: IsoDate;
	testedCount: number;
	/** People at or above the 100 mcg/L urine screening value. */
	highCount: number;
}

export interface Village {
	kind: 'village';
	/** 8-digit DOPA village code. */
	code: string;
	name: string;
	moo?: number;
	subdistrict: string;
	district: string;
	province: string;
	lat: number;
	lon: number;
	/** May be empty: a village with no screening is still listed as not screened. */
	screenings: readonly VillageScreening[];
}

export type SampleResult = { type: 'value'; value: number } | { type: 'belowDetection' };

export type ArsenicForm = 'total' | 'inorganic';
export type AquaticTissue = 'เนื้อ' | 'ทั้งตัว' | 'อื่นๆ';

export const PRODUCE_GROUPS = ['polished_rice', 'husked_rice', 'other_crop'] as const;
export type ProduceGroup = (typeof PRODUCE_GROUPS)[number];

/** The import file and the pages name a group by the same Thai words. */
export const PRODUCE_GROUP_LABEL: Record<ProduceGroup, string> = {
	polished_rice: 'ข้าวขัดสี',
	husked_rice: 'ข้าวกล้อง',
	other_crop: 'พืชอื่น'
};

interface SampleBase {
	date: IsoDate;
	result: SampleResult;
}

export interface AquaticAnimalSample extends SampleBase {
	species: string;
	tissue: AquaticTissue;
	arsenicForm: ArsenicForm;
	produceGroup?: never;
	produceName?: never;
}

interface ProduceSampleBase extends SampleBase {
	produceName: string;
	species?: never;
	tissue?: never;
}

/** Crops other than rice are always tested as total arsenic. */
export type AgriculturalProduceSample = ProduceSampleBase &
	(
		| { produceGroup: Exclude<ProduceGroup, 'other_crop'>; arsenicForm: ArsenicForm }
		| { produceGroup: 'other_crop'; arsenicForm: 'total' }
	);

export interface PlainSample extends SampleBase {
	species?: never;
	tissue?: never;
	arsenicForm?: never;
	produceGroup?: never;
	produceName?: never;
}

export type SampleOf<M extends SampleMedium> = M extends 'aquatic_animal'
	? AquaticAnimalSample
	: M extends 'agricultural_produce'
		? AgriculturalProduceSample
		: PlainSample;

export type EnvironmentalSample = SampleOf<SampleMedium>;

export interface SamplingSiteOf<M extends SampleMedium> {
	kind: M;
	/** Unique only within its medium. */
	code: string;
	name: string;
	lat: number;
	lon: number;
	/** Non-empty: a site with no samples at all is never shown (OQ-17), so the loader drops it. */
	samples: NonEmptyArray<SampleOf<M>>;
}

export type SamplingSite = { [M in SampleMedium]: SamplingSiteOf<M> }[SampleMedium];

export type Place = Village | SamplingSite;

export type PlaceKey = `${DataKind}:${string}`;

export function placeKey(place: Place): PlaceKey {
	return `${place.kind}:${place.code}`;
}

export interface MonthRange {
	from: YearMonth;
	to: YearMonth;
}

/** What the map page `load` returns. */
export interface MapData {
	villages: Village[];
	sites: SamplingSite[];
}

export type UserRole = 'viewer' | 'admin';

/**
 * Rows as the Backend Schema tables hold them. The fixture, the import checker and the data store
 * all speak these shapes, so the database can later replace the store without touching the rest.
 */
import type {
	AquaticTissue,
	ArsenicForm,
	DataKind,
	ProduceGroup,
	SampleMedium
} from '$lib/domain/model';

export interface VillageRow {
	villageCode: string;
	villageName: string;
	moo: number | null;
	subdistrict: string;
	district: string;
	province: string;
	lat: number;
	lon: number;
}

export interface VillageScreeningRow {
	villageCode: string;
	screeningDate: string;
	testedCount: number;
	highCount: number;
}

export interface SamplingSiteRow {
	medium: SampleMedium;
	siteCode: string;
	siteName: string;
	lat: number;
	lon: number;
}

export interface EnvironmentalSampleRow {
	medium: SampleMedium;
	siteCode: string;
	sampleDate: string;
	/** Null exactly when belowDetection is true. */
	result: number | null;
	belowDetection: boolean;
	species: string | null;
	tissue: AquaticTissue | null;
	arsenicForm: ArsenicForm | null;
	produceGroup: ProduceGroup | null;
	produceName: string | null;
}

/** One data kind's rows: the list sheet's places and the result sheet's results. */
export type KindData<K extends DataKind> = K extends 'village'
	? { places: VillageRow[]; results: VillageScreeningRow[] }
	: { places: SamplingSiteRow[]; results: EnvironmentalSampleRow[] };

export type Dataset = { [K in DataKind]: KindData<K> };

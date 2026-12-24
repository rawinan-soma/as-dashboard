import { parseIsoDate } from '$lib/domain/dates';
import {
	SAMPLE_MEDIA,
	type EnvironmentalSample,
	type MapData,
	type PlaceKey,
	type SamplingSite,
	type Village,
	type VillageScreening
} from '$lib/domain/model';
import { currentData } from './data-store';
import type { EnvironmentalSampleRow } from './rows';

function required<T>(value: T | null, what: string): T {
	if (value === null) throw new Error(`Missing ${what}`);
	return value;
}

function toSample(row: EnvironmentalSampleRow): EnvironmentalSample {
	const where = `${row.medium} ${row.siteCode} ${row.sampleDate}`;
	const base = {
		date: parseIsoDate(row.sampleDate),
		result: row.belowDetection
			? ({ type: 'belowDetection' } as const)
			: ({ type: 'value', value: required(row.result, `result for ${where}`) } as const)
	};
	if (row.medium === 'aquatic_animal') {
		return {
			...base,
			species: required(row.species, `species for ${where}`),
			tissue: required(row.tissue, `tissue for ${where}`),
			arsenicForm: required(row.arsenicForm, `arsenic form for ${where}`)
		};
	}
	if (row.medium === 'agricultural_produce') {
		const produceGroup = required(row.produceGroup, `produce group for ${where}`);
		const arsenicForm = required(row.arsenicForm, `arsenic form for ${where}`);
		const named = { ...base, produceName: required(row.produceName, `produce name for ${where}`) };
		if (produceGroup !== 'other_crop') return { ...named, produceGroup, arsenicForm };
		if (arsenicForm !== 'total') throw new Error(`Inorganic result of another crop: ${where}`);
		return { ...named, produceGroup, arsenicForm };
	}
	return base;
}

const byDate = (a: { date: string }, b: { date: string }) => a.date.localeCompare(b.date);

/** Every place with every result, sent once (TD-21). */
export async function loadMapData(): Promise<MapData> {
	const data = await currentData();
	const screenings = new Map<string, VillageScreening[]>();
	for (const row of data.village.results) {
		const list = screenings.get(row.villageCode) ?? [];
		list.push({
			date: parseIsoDate(row.screeningDate),
			testedCount: row.testedCount,
			highCount: row.highCount
		});
		screenings.set(row.villageCode, list);
	}

	const villages: Village[] = data.village.places.map((row) => ({
		kind: 'village',
		code: row.villageCode,
		name: row.villageName,
		...(row.moo === null ? {} : { moo: row.moo }),
		subdistrict: row.subdistrict,
		district: row.district,
		province: row.province,
		lat: row.lat,
		lon: row.lon,
		screenings: (screenings.get(row.villageCode) ?? []).sort(byDate)
	}));

	const samples = new Map<PlaceKey, EnvironmentalSample[]>();
	for (const row of SAMPLE_MEDIA.flatMap((medium) => data[medium].results)) {
		const key: PlaceKey = `${row.medium}:${row.siteCode}`;
		const list = samples.get(key) ?? [];
		list.push(toSample(row));
		samples.set(key, list);
	}

	const samplingSites = SAMPLE_MEDIA.flatMap((medium) => data[medium].places);
	const sites = samplingSites.flatMap((row): SamplingSite[] => {
		const own = samples.get(`${row.medium}:${row.siteCode}`)?.sort(byDate);
		// A site with no result at all is never shown, even with the no-samples switch on (OQ-17).
		if (!own?.length) return [];
		return [
			{
				kind: row.medium,
				code: row.siteCode,
				name: row.siteName,
				lat: row.lat,
				lon: row.lon,
				samples: own as [EnvironmentalSample, ...EnvironmentalSample[]]
			} as SamplingSite
		];
	});

	return { villages, sites };
}

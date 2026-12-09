/**
 * The made-up district (NFR-06) as sample-data rows, for the dev seed and the tests. It writes no
 * import and no audit entry, so every kind still reads as never imported.
 */
import type { SampleMedium } from '../../domain/model.ts';
import * as fixture from '../fixtures/district.ts';
import type { Dataset } from '../rows.ts';
import type { Executor } from './client.ts';
import { replaceDataset } from './sample-data.ts';

const medium = (m: SampleMedium) => ({
	places: fixture.samplingSites.filter((row) => row.medium === m),
	results: fixture.environmentalSamples.filter((row) => row.medium === m)
});

export const district: Dataset = {
	village: { places: fixture.villages, results: fixture.villageScreenings },
	water: medium('water'),
	aquatic_animal: medium('aquatic_animal'),
	sediment: medium('sediment')
};

/** Replaces the four sample-data tables with the district, in one transaction. */
export async function seedDistrict(ex: Executor): Promise<void> {
	await ex.transaction((tx) => replaceDataset(tx, district));
}

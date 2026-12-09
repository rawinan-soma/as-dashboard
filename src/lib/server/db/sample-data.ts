/**
 * The four sample-data tables, one data kind at a time (FR-10). Used by the data store and the
 * dev seed, so it imports no SvelteKit alias at run time.
 */
import { asc, count, eq } from 'drizzle-orm';
import type { DataKind, SampleMedium } from '$lib/domain/model';
import type { KindCount } from '$lib/import/contract';
import type { Dataset, KindData } from '../rows.ts';
import type { Executor } from './client.ts';
import { environmentalSamples, samplingSites, villages, villageScreenings } from './schema.ts';

/** A sample row as the app speaks it: every column but the row id. */
const sampleColumns = {
	medium: environmentalSamples.medium,
	siteCode: environmentalSamples.siteCode,
	sampleDate: environmentalSamples.sampleDate,
	result: environmentalSamples.result,
	belowDetection: environmentalSamples.belowDetection,
	species: environmentalSamples.species,
	tissue: environmentalSamples.tissue,
	arsenicForm: environmentalSamples.arsenicForm
};

/** Keeps each insert well under PostgreSQL's 65,535 bind parameters (9 columns at most). */
const CHUNK = 1000;

async function insertChunked<R>(rows: R[], insert: (chunk: R[]) => Promise<unknown>) {
	for (let start = 0; start < rows.length; start += CHUNK) {
		await insert(rows.slice(start, start + CHUNK));
	}
}

export async function readKind<K extends DataKind>(ex: Executor, kind: K): Promise<KindData<K>> {
	if (kind === 'village') {
		return {
			places: await ex.select().from(villages).orderBy(asc(villages.villageCode)),
			results: await ex
				.select()
				.from(villageScreenings)
				.orderBy(asc(villageScreenings.villageCode), asc(villageScreenings.screeningDate))
		} as KindData<K>;
	}
	const medium = kind as SampleMedium;
	return {
		places: await ex
			.select()
			.from(samplingSites)
			.where(eq(samplingSites.medium, medium))
			.orderBy(asc(samplingSites.siteCode)),
		results: await ex
			.select(sampleColumns)
			.from(environmentalSamples)
			.where(eq(environmentalSamples.medium, medium))
			.orderBy(asc(environmentalSamples.id))
	} as KindData<K>;
}

export async function countKind(ex: Executor, kind: DataKind): Promise<KindCount> {
	if (kind === 'village') {
		const [{ places }] = await ex.select({ places: count() }).from(villages);
		const [{ results }] = await ex.select({ results: count() }).from(villageScreenings);
		return { places, results };
	}
	const medium = kind as SampleMedium;
	const [{ places }] = await ex
		.select({ places: count() })
		.from(samplingSites)
		.where(eq(samplingSites.medium, medium));
	const [{ results }] = await ex
		.select({ results: count() })
		.from(environmentalSamples)
		.where(eq(environmentalSamples.medium, medium));
	return { places, results };
}

/**
 * Deletes every row of one kind, which cascades to its results, then inserts the given rows.
 * Kinds not named are not touched. Run it inside the caller's transaction.
 */
export async function replaceKind<K extends DataKind>(
	ex: Executor,
	kind: K,
	data: KindData<K>
): Promise<void> {
	if (kind === 'village') {
		const { places, results } = data as KindData<'village'>;
		await ex.delete(villages);
		await insertChunked(places, (chunk) => ex.insert(villages).values(chunk));
		await insertChunked(results, (chunk) => ex.insert(villageScreenings).values(chunk));
		return;
	}
	const { places, results } = data as KindData<SampleMedium>;
	await ex.delete(samplingSites).where(eq(samplingSites.medium, kind as SampleMedium));
	await insertChunked(places, (chunk) => ex.insert(samplingSites).values(chunk));
	await insertChunked(results, (chunk) => ex.insert(environmentalSamples).values(chunk));
}

export async function replaceDataset(ex: Executor, data: Partial<Dataset>): Promise<void> {
	for (const [kind, rows] of Object.entries(data) as [DataKind, KindData<DataKind>][]) {
		await replaceKind(ex, kind, rows);
	}
}

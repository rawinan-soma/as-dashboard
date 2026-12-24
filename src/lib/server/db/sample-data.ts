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

/** Keeps each insert well under PostgreSQL's 65,535 bind parameters (11 columns at most). */
const CHUNK = 1000;

async function insertChunked<R>(rows: R[], insert: (chunk: R[]) => Promise<unknown>) {
	for (let start = 0; start < rows.length; start += CHUNK) {
		await insert(rows.slice(start, start + CHUNK));
	}
}

/** What the data store does with one kind's rows: its list table and its result table. */
interface KindTables<K extends DataKind> {
	read(ex: Executor): Promise<KindData<K>>;
	count(ex: Executor): Promise<KindCount>;
	/** Deletes every row of the kind, which cascades to its results, then inserts `data`. */
	replace(ex: Executor, data: KindData<K>): Promise<void>;
}

const villageTables: KindTables<'village'> = {
	read: async (ex) => ({
		places: await ex.select().from(villages).orderBy(asc(villages.villageCode)),
		results: await ex
			.select()
			.from(villageScreenings)
			.orderBy(asc(villageScreenings.villageCode), asc(villageScreenings.screeningDate))
	}),
	count: async (ex) => {
		const [{ places }] = await ex.select({ places: count() }).from(villages);
		const [{ results }] = await ex.select({ results: count() }).from(villageScreenings);
		return { places, results };
	},
	replace: async (ex, { places, results }) => {
		await ex.delete(villages);
		await insertChunked(places, (chunk) => ex.insert(villages).values(chunk));
		await insertChunked(results, (chunk) => ex.insert(villageScreenings).values(chunk));
	}
};

/** A sample row as the app speaks it: every column but the row id. */
const sampleColumns = {
	medium: environmentalSamples.medium,
	siteCode: environmentalSamples.siteCode,
	sampleDate: environmentalSamples.sampleDate,
	result: environmentalSamples.result,
	belowDetection: environmentalSamples.belowDetection,
	species: environmentalSamples.species,
	tissue: environmentalSamples.tissue,
	arsenicForm: environmentalSamples.arsenicForm,
	produceGroup: environmentalSamples.produceGroup,
	produceName: environmentalSamples.produceName
};

/** The sites and samples of one medium: both tables, filtered by `medium`. */
function mediumTables<M extends SampleMedium>(medium: M): KindTables<M> {
	const isSite = eq(samplingSites.medium, medium);
	const isSample = eq(environmentalSamples.medium, medium);
	return {
		read: async (ex) =>
			({
				places: await ex
					.select()
					.from(samplingSites)
					.where(isSite)
					.orderBy(asc(samplingSites.siteCode)),
				results: await ex
					.select(sampleColumns)
					.from(environmentalSamples)
					.where(isSample)
					.orderBy(asc(environmentalSamples.id))
			}) as KindData<M>,
		count: async (ex) => {
			const [{ places }] = await ex.select({ places: count() }).from(samplingSites).where(isSite);
			const [{ results }] = await ex
				.select({ results: count() })
				.from(environmentalSamples)
				.where(isSample);
			return { places, results };
		},
		replace: async (ex, data) => {
			const { places, results } = data as KindData<SampleMedium>;
			await ex.delete(samplingSites).where(isSite);
			await insertChunked(places, (chunk) => ex.insert(samplingSites).values(chunk));
			await insertChunked(results, (chunk) => ex.insert(environmentalSamples).values(chunk));
		}
	};
}

const TABLES: { [K in DataKind]: KindTables<K> } = {
	village: villageTables,
	water: mediumTables('water'),
	water_supply: mediumTables('water_supply'),
	drinking_water: mediumTables('drinking_water'),
	aquatic_animal: mediumTables('aquatic_animal'),
	sediment: mediumTables('sediment'),
	agricultural_produce: mediumTables('agricultural_produce')
};

/** TypeScript cannot narrow a mapped type by a generic key, hence the cast. */
const tablesOf = <K extends DataKind>(kind: K) => TABLES[kind] as KindTables<K>;

export const readKind = <K extends DataKind>(ex: Executor, kind: K) => tablesOf(kind).read(ex);

export const countKind = (ex: Executor, kind: DataKind) => tablesOf(kind).count(ex);

/** Kinds not named are not touched. Run it inside the caller's transaction. */
export const replaceKind = <K extends DataKind>(ex: Executor, kind: K, data: KindData<K>) =>
	tablesOf(kind).replace(ex, data);

export async function replaceDataset(ex: Executor, data: Partial<Dataset>): Promise<void> {
	for (const [kind, rows] of Object.entries(data) as [DataKind, KindData<DataKind>][]) {
		await replaceKind(ex, kind, rows);
	}
}

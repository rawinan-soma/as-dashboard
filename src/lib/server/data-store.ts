/**
 * The dashboard's data until the database exists: starts as the made-up fixture and changes only
 * through `replaceKinds`. Every change builds a whole new state and swaps one reference, so a
 * reader never sees half an import and a throw leaves the old state in place (FR-10, OQ-26).
 */
import { DATA_KINDS, type DataKind, type SampleMedium } from '$lib/domain/model';
import type { CurrentKind, ImportRecord } from '$lib/import/contract';
import * as fixture from './fixtures/district';
import { oneAtATime } from './one-at-a-time';
import type { Dataset, KindData } from './rows';

export interface StoredImport extends ImportRecord {
	content: Uint8Array;
}

interface State {
	data: Dataset;
	importedAt: Record<DataKind, string | null>;
	/** Oldest first. */
	imports: readonly StoredImport[];
}

function fixtureMedium(medium: SampleMedium): KindData<SampleMedium> {
	return {
		places: fixture.samplingSites.filter((row) => row.medium === medium),
		results: fixture.environmentalSamples.filter((row) => row.medium === medium)
	};
}

function initialState(): State {
	return {
		data: {
			village: { places: fixture.villages, results: fixture.villageScreenings },
			water: fixtureMedium('water'),
			aquatic_animal: fixtureMedium('aquatic_animal'),
			sediment: fixtureMedium('sediment')
		},
		importedAt: { village: null, water: null, aquatic_animal: null, sediment: null },
		imports: []
	};
}

let state: State = initialState();
const changes = oneAtATime();

export async function currentData(): Promise<Dataset> {
	return state.data;
}

export async function currentKinds(): Promise<CurrentKind[]> {
	return DATA_KINDS.map((kind) => ({
		kind,
		count: { places: state.data[kind].places.length, results: state.data[kind].results.length },
		importedAt: state.importedAt[kind]
	}));
}

/** Newest first, without file content. */
export async function importHistory(): Promise<ImportRecord[]> {
	return state.imports
		.map(({ id, fileName, kinds, importedBy, importedAt }) => ({
			id,
			fileName,
			kinds: [...kinds],
			importedBy,
			importedAt
		}))
		.reverse();
}

export async function storedImport(id: number): Promise<StoredImport | undefined> {
	return state.imports.find((record) => record.id === id);
}

export interface Replacement {
	fileName: string;
	content: Uint8Array;
	data: Partial<Dataset>;
	importedBy: string;
	now: Date;
	/**
	 * Runs inside the swap with the new record, before the new state is visible. The audit entry
	 * (FR-24) goes here: if it throws, nothing changes (OQ-26).
	 */
	audit?: (record: ImportRecord) => Promise<unknown>;
}

/** Replaces every kind in `data` and stores the original file, all or nothing. */
export async function replaceKinds({
	fileName,
	content,
	data,
	importedBy,
	now,
	audit
}: Replacement): Promise<ImportRecord> {
	return changes(async () => {
		const kinds = DATA_KINDS.filter((kind) => data[kind] !== undefined);
		if (kinds.length === 0) throw new Error('An import must replace at least one kind');

		const importedAt = now.toISOString();
		const record: StoredImport = {
			id: (state.imports.at(-1)?.id ?? 0) + 1,
			fileName,
			kinds,
			importedBy,
			importedAt,
			content: content.slice()
		};
		const next: State = {
			data: { ...state.data, ...Object.fromEntries(kinds.map((kind) => [kind, data[kind]])) },
			importedAt: {
				...state.importedAt,
				...Object.fromEntries(kinds.map((kind) => [kind, importedAt]))
			},
			imports: [...state.imports, record]
		};
		await audit?.(record);
		state = next;
		return (await importHistory())[0];
	});
}

/** Test-only: back to the fixture with no imports. */
export function resetStore(): void {
	state = initialState();
}

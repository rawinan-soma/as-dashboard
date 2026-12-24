import type { DataKind } from '$lib/domain/model';

/** The fourteen template sheets, two per data kind: a list sheet and its result sheet (#6, #12). */
export const SHEET_PAIRS = {
	village: { list: 'village', results: 'village_screening' },
	water: { list: 'water_site', results: 'water' },
	water_supply: { list: 'water_supply_site', results: 'water_supply' },
	drinking_water: { list: 'drinking_water_site', results: 'drinking_water' },
	aquatic_animal: { list: 'aquatic_animal_site', results: 'aquatic_animal' },
	sediment: { list: 'sediment_site', results: 'sediment' },
	agricultural_produce: { list: 'agricultural_produce_site', results: 'agricultural_produce' }
} as const satisfies Record<DataKind, { list: string; results: string }>;

export type SheetName = {
	[K in DataKind]: (typeof SHEET_PAIRS)[K]['list'] | (typeof SHEET_PAIRS)[K]['results'];
}[DataKind];

/** Rows of one kind: places in the list sheet and results in the result sheet. */
export interface KindCount {
	places: number;
	results: number;
}

/** What the dashboard holds now for one kind, in DATA_KINDS order on the page. */
export interface CurrentKind {
	kind: DataKind;
	count: KindCount;
	/** ISO instant of the import that last replaced this kind; null while it holds the fixture. */
	importedAt: string | null;
}

/** One stored original file (FR-12). Never carries the file content. */
export interface ImportRecord {
	id: number;
	fileName: string;
	kinds: DataKind[];
	importedBy: string;
	/** ISO instant. */
	importedAt: string;
}

/**
 * Every row that broke one rule in one column of one sheet (FR-11). `problem` is the same Thai
 * sentence for every row that broke the rule, so the page can show one line per rule and expand
 * it to the rows. `row` numbers are Excel row numbers as the admin sees them in the file.
 */
export interface IssueGroup {
	sheet: SheetName;
	column: string;
	problem: string;
	rows: number[];
}

export interface ImportPageData {
	current: CurrentKind[];
	history: ImportRecord[];
}

/** The result of the `check` and `import` form actions. */
export type ImportOutcome =
	/** The file as a whole was refused before any row was read: not .xlsx, too big, an unpaired sheet. */
	| { step: 'rejected'; fileName: string; message: string }
	/** At least one row broke a check. Nothing was imported. */
	| { step: 'invalid'; fileName: string; issueCount: number; groups: IssueGroup[] }
	/** Every row passed; the admin confirms these replacements next (OQ-46). */
	| { step: 'ready'; fileName: string; replaces: { kind: DataKind; count: KindCount }[] }
	| { step: 'done'; fileName: string; replaced: DataKind[] }
	/** Saving failed inside the transaction; nothing changed (OQ-26). */
	| { step: 'failed'; fileName: string; message: string };

/** OQ-12. The production server's BODY_SIZE_LIMIT must sit above this, or the upload never arrives. */
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
/** OQ-12, OQ-20. Data rows in the whole file: every list and result sheet together. */
export const MAX_ROWS = 50_000;

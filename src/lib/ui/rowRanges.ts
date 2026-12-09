const count = new Intl.NumberFormat('en-US');

/** Sorted Excel row numbers → `["3–1,842", "1,850", "1,900–1,902"]`, so 1,840 rows read as one run. */
export function rowRanges(rows: readonly number[]): string[] {
	const runs: string[] = [];
	let start = rows[0];
	let prev = rows[0];
	for (const row of rows.slice(1).concat(Number.NaN)) {
		if (row === prev + 1) {
			prev = row;
			continue;
		}
		if (start !== undefined) {
			runs.push(
				start === prev ? count.format(start) : `${count.format(start)}–${count.format(prev)}`
			);
		}
		start = row;
		prev = row;
	}
	return runs;
}

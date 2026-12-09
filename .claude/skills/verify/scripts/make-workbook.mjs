#!/usr/bin/env node
// Usage: node .claude/skills/verify/scripts/make-workbook.mjs <out.xlsx> [--rows=limit] [--bytes=<n>]
// Writes the complete, valid import file the unit tests use (every kind, codes starting with 88).
// --rows=limit writes the 50,000-row file the Playwright suite (tests/e2e/) imports instead.
// --bytes=<n> pads it to exactly n bytes with a picture of random bytes on the first sheet, which
// the importer ignores, so the file stays valid.
import { writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const out = process.argv.slice(2).find((arg) => !arg.startsWith('--'));
const bytesFlag = process.argv.find((arg) => arg.startsWith('--bytes='));
const target = bytesFlag ? Number(bytesFlag.slice('--bytes='.length)) : null;
const atLimit = process.argv.includes('--rows=limit');
if (!out || (target !== null && !Number.isInteger(target))) {
	console.error('usage: make-workbook.mjs <out.xlsx> [--rows=limit] [--bytes=<n>]');
	process.exit(2);
}
const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const { workbookBytes, validSheets, limitSheets, padWorkbook } = await import(
	join(root, 'src/lib/server/import/test-workbook.ts')
);
const valid = await workbookBytes(atLimit ? limitSheets() : validSheets());
try {
	await writeFile(out, target === null ? valid : await padWorkbook(valid, target));
} catch (e) {
	console.error(e instanceof Error ? e.message : e);
	process.exit(1);
}
console.log(out);

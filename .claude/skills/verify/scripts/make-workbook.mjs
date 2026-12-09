#!/usr/bin/env node
// Usage: node .claude/skills/verify/scripts/make-workbook.mjs <out.xlsx>
// Writes the complete, valid import file the unit tests use (every kind, codes starting with 88).
import { writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const out = process.argv[2];
if (!out) {
	console.error('usage: make-workbook.mjs <out.xlsx>');
	process.exit(2);
}
const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const { workbookBytes, validSheets } = await import(
	join(root, 'src/lib/server/import/test-workbook.ts')
);
await writeFile(out, await workbookBytes(validSheets()));
console.log(out);

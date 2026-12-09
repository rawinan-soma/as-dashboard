#!/usr/bin/env node
// Usage: node .claude/skills/verify/scripts/make-workbook.mjs <out.xlsx> [--bytes=<n>]
// Writes the complete, valid import file the unit tests use (every kind, codes starting with 88).
// --bytes=<n> pads it to exactly n bytes with a picture of random bytes on the first sheet, which
// the importer ignores, so the file stays valid.
import { randomBytes } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import ExcelJS from 'exceljs';

const out = process.argv.slice(2).find((arg) => !arg.startsWith('--'));
const bytesFlag = process.argv.find((arg) => arg.startsWith('--bytes='));
const target = bytesFlag ? Number(bytesFlag.slice('--bytes='.length)) : null;
if (!out || (target !== null && !Number.isInteger(target))) {
	console.error('usage: make-workbook.mjs <out.xlsx> [--bytes=<n>]');
	process.exit(2);
}
const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const { workbookBytes, validSheets } = await import(
	join(root, 'src/lib/server/import/test-workbook.ts')
);
const valid = await workbookBytes(validSheets());

async function padded(size) {
	const workbook = new ExcelJS.Workbook();
	await workbook.xlsx.load(valid);
	const picture = workbook.addImage({ buffer: randomBytes(size), extension: 'png' });
	workbook.worksheets[0].addImage(picture, 'C3:D4');
	return new Uint8Array(await workbook.xlsx.writeBuffer());
}

let bytes = valid;
if (target !== null) {
	let size = target - valid.length;
	bytes = await padded(size);
	for (let tries = 0; tries < 5 && bytes.length !== target; tries++) {
		size += target - bytes.length;
		bytes = await padded(size);
	}
	if (bytes.length !== target) {
		console.error(`could not pad to ${target} bytes; got ${bytes.length}`);
		process.exit(1);
	}
}
await writeFile(out, bytes);
console.log(out);

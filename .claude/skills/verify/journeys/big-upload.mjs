import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect } from '@playwright/test';

export const role = 'admin';
export const launch = ['built', 'compose'];

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

export async function run({ page, evidence, open, step, note }) {
	const file = join(evidence, 'verify-10mb.xlsx');
	execFileSync('node', [
		join(dirname(fileURLToPath(import.meta.url)), '../scripts/make-workbook.mjs'),
		file,
		`--bytes=${MAX_FILE_BYTES}`
	]);
	const uploaded = await readFile(file);
	expect(uploaded.length).toBe(MAX_FILE_BYTES);
	note('uploadBytes', uploaded.length);

	await open('/admin/import');
	await page.locator('#file').setInputFiles(file);
	const confirm = page.getByRole('button', { name: /^ยืนยัน แทนที่/ });
	await expect(confirm, 'the check action read the whole file').toBeVisible({ timeout: 60_000 });
	await step('checked-ready');
	await confirm.click();
	await expect(page.getByRole('link', { name: 'ดูบนแผนที่' })).toBeVisible({ timeout: 60_000 });
	await step('imported');

	const history = page.locator('section[aria-labelledby="history-heading"]');
	await expect(history).toContainText('verify-10mb.xlsx');
	const href = await history.locator('a[href*="/admin/import/"]').first().getAttribute('href');
	const stored = await page.request.get(new URL(href, page.url()).href);
	expect(stored.status()).toBe(200);
	const body = await stored.body();
	expect(body.length).toBe(MAX_FILE_BYTES);
	expect(sha256(body), 'stored file is the 10 MB upload').toBe(sha256(uploaded));
	note('storedFileMatchesUpload', { href, bytes: body.length });
}

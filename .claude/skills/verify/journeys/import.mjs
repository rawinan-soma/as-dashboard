import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect } from '@playwright/test';

export const role = 'admin';

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

export async function run({ page, evidence, open, step, note }) {
	const file = join(evidence, 'verify-import.xlsx');
	execFileSync('node', [
		join(dirname(fileURLToPath(import.meta.url)), '../scripts/make-workbook.mjs'),
		file
	]);
	const uploaded = await readFile(file);

	await open('/');
	const markersBefore = await page.locator('.place-marker').count();
	note('markersBefore', markersBefore);

	await open('/admin/import');
	await step('import-page');
	await page.locator('#file').setInputFiles(file);
	const confirm = page.getByRole('button', { name: /^ยืนยัน แทนที่/ });
	await expect(confirm).toBeVisible({ timeout: 15_000 });
	await step('checked-ready');
	await confirm.click();
	await expect(page.getByRole('link', { name: 'ดูบนแผนที่' })).toBeVisible({ timeout: 15_000 });
	await step('imported');

	const history = page.locator('section[aria-labelledby="history-heading"]');
	await expect(history).toContainText('verify-import.xlsx');
	const href = await history.locator('a[href*="/admin/import/"]').first().getAttribute('href');
	expect(href).toMatch(/\/admin\/import\/\d+$/);
	const stored = await page.request.get(new URL(href, page.url()).href);
	expect(stored.status()).toBe(200);
	expect(sha256(await stored.body()), 'stored file is the uploaded file').toBe(sha256(uploaded));
	note('storedFileMatchesUpload', href);

	await open('/');
	await expect.poll(() => page.locator('.place-marker').count()).not.toBe(markersBefore);
	note('markersAfter', await page.locator('.place-marker').count());
	await step('map-after-import');
}

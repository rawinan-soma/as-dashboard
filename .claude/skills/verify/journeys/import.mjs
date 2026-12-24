import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect } from '@playwright/test';

export const role = 'admin';

// Long enough to need a second line in the audit log.
const FILE_NAME =
	'ผลตรวจสารหนูในสิ่งแวดล้อมและผลิตผลทางการเกษตร ทุกจุดเก็บตัวอย่าง รอบเดือนเมษายน 2569 ฉบับแก้ไขครั้งที่ 2.xlsx';

// Three places of the file with one total result of 0.25 mg/kg each, one per produce group.
const PRODUCE_STATUSES = {
	ตลาดทดสอบ: 'ต้องตรวจ inorganic',
	โรงสีทดสอบ: 'ไม่เกินเกณฑ์',
	แผงผักทดสอบ: 'ไม่เกินเกณฑ์'
};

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
	await page.locator('#file').setInputFiles({
		name: FILE_NAME,
		mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
		buffer: uploaded
	});
	const confirm = page.getByRole('button', { name: /^ยืนยัน แทนที่/ });
	await expect(confirm).toBeVisible({ timeout: 15_000 });
	await step('checked-ready');
	await confirm.click();
	await expect(page.getByRole('link', { name: 'ดูบนแผนที่' })).toBeVisible({ timeout: 15_000 });
	await step('imported');

	const history = page.locator('section[aria-labelledby="history-heading"]');
	await expect(history).toContainText(FILE_NAME);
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

	const list = page.locator('#list-agricultural_produce');
	const placeHistory = page.locator('section[aria-labelledby="history-heading"]');
	for (const [name, status] of Object.entries(PRODUCE_STATUSES)) {
		const row = list.getByRole('button', { name });
		await expect(row).toContainText(status);
		await expect(row).toContainText('0.25 mg/kg');
		await row.click();
		await expect(placeHistory.getByRole('heading', { name })).toBeVisible();
		await step('produce-place');
	}
	note('produceAt0.25Total', await list.locator('li').allInnerTexts());

	await open('/admin/audit');
	const entry = page.locator('tbody tr').first();
	await expect(entry).toContainText(FILE_NAME);
	const kinds = entry.getByText(/^แทนที่ /);
	await expect(kinds).toHaveText(/ตะกอนดิน, ผลิตผลทางการเกษตร$/);
	const cell = await entry.locator('td').last().boundingBox();
	for (const text of [entry.getByText(FILE_NAME), kinds]) {
		const box = await text.boundingBox();
		expect(box.x + box.width, 'the text stays inside its cell').toBeLessThanOrEqual(
			cell.x + cell.width
		);
	}
	note('auditEntry', await entry.innerText());
	await step('audit-entry');
}

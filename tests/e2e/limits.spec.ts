/**
 * The pilot timing targets (OQ-12) with a made-up file at the import limit: 10 MB and 50,000 rows.
 * NFR-15: the check and the import each finish within 60 s, and a file with an error in its last
 * row is refused within 60 s. NFR-14: the map then shows every place within 3 s of opening it.
 */
import { writeFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { MAX_FILE_BYTES, MAX_ROWS } from '../../src/lib/import/contract.ts';
import {
	limitSheets,
	padWorkbook,
	workbookBytes
} from '../../src/lib/server/import/test-workbook.ts';
import { signIn } from './sign-in.ts';

const IMPORT_LIMIT_MS = 60_000;
const MAP_LIMIT_MS = 3_000;

const sheets = limitSheets();
const LIST_SHEETS = [
	'village',
	'water_site',
	'water_supply_site',
	'drinking_water_site',
	'aquatic_animal_site',
	'sediment_site',
	'agricultural_produce_site'
];
const places = LIST_SHEETS.reduce((sum, name) => sum + sheets[name].rows.length, 0);

test.describe.configure({ mode: 'serial' });

let validFile: string;
let brokenFile: string;

test.beforeAll(async () => {
	test.setTimeout(120_000);
	const rows = Object.values(sheets).reduce((sum, sheet) => sum + sheet.rows.length, 0);
	expect(rows, 'data rows in the file').toBe(MAX_ROWS);

	validFile = test.info().outputPath('limit.xlsx');
	await writeFile(validFile, await padWorkbook(await workbookBytes(sheets), MAX_FILE_BYTES));

	const broken = limitSheets();
	broken.agricultural_produce.rows.at(-1)![5] = -1;
	brokenFile = test.info().outputPath('limit-last-row-error.xlsx');
	await writeFile(brokenFile, await padWorkbook(await workbookBytes(broken), MAX_FILE_BYTES));
});

/** Runs `action` and returns how long it took, recorded on the test and in the log. */
async function timed(label: string, action: () => Promise<unknown>): Promise<number> {
	const start = performance.now();
	await action();
	const ms = Math.round(performance.now() - start);
	test.info().annotations.push({ type: 'timing', description: `${label}: ${ms} ms` });
	console.log(`timing ${test.info().project.name} ${label}: ${ms} ms`);
	return ms;
}

test('the check refuses a file at the limit with an error in its last row within 60 s', async ({
	page
}) => {
	test.setTimeout(3 * IMPORT_LIMIT_MS);
	await signIn(page, 'admin');
	await page.goto('/admin/import');
	const ms = await timed('check of the file with an error in its last row', async () => {
		await page.locator('#file').setInputFiles(brokenFile);
		await expect(page.getByText('พบข้อผิดพลาด 1 รายการ')).toBeVisible({
			timeout: IMPORT_LIMIT_MS
		});
	});
	expect(ms).toBeLessThanOrEqual(IMPORT_LIMIT_MS);
	const lastRow = (sheets.agricultural_produce.rows.length + 2).toLocaleString('en-US');
	await expect(page.getByRole('heading', { name: /^sheet agricultural_produce/ })).toBeVisible();
	await expect(page.getByText(`result ต้องไม่ติดลบ แถว ${lastRow}`)).toBeVisible();
});

test('an admin checks and imports a file at the limit within 60 s each', async ({ page }) => {
	test.setTimeout(3 * IMPORT_LIMIT_MS);
	await signIn(page, 'admin');
	await page.goto('/admin/import');

	const confirm = page.getByRole('button', { name: /^ยืนยัน แทนที่/ });
	const check = await timed('check of the valid file', async () => {
		await page.locator('#file').setInputFiles(validFile);
		await expect(confirm).toBeVisible({ timeout: IMPORT_LIMIT_MS });
	});
	expect(check).toBeLessThanOrEqual(IMPORT_LIMIT_MS);

	const imported = await timed('import of the valid file', async () => {
		await confirm.click();
		await expect(page.getByRole('link', { name: 'ดูบนแผนที่' })).toBeVisible({
			timeout: IMPORT_LIMIT_MS
		});
	});
	expect(imported).toBeLessThanOrEqual(IMPORT_LIMIT_MS);
	await expect(page.locator('section[aria-labelledby="history-heading"]')).toContainText(
		'limit.xlsx'
	);
});

test('the map shows every place of the limit data within 3 s', async ({ page }) => {
	// Map tiles come from openstreetmap.org; the suite never calls an outside service.
	await page.route(/tile\.openstreetmap\.org/, (route) => route.abort());
	await signIn(page, 'viewer');
	const ms = await timed(`map load with ${places} places`, async () => {
		await page.goto('/', { waitUntil: 'commit' });
		await page.waitForFunction(
			(count) => document.querySelectorAll('.place-marker').length >= count,
			places,
			{ polling: 'raf', timeout: 4 * MAP_LIMIT_MS }
		);
	});
	expect(ms).toBeLessThanOrEqual(MAP_LIMIT_MS);
	await expect(page.locator('.place-marker')).toHaveCount(places);
});

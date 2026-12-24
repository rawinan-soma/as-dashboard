import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect } from '@playwright/test';
import ExcelJS from 'exceljs';
import { SHEET_PAIRS } from '../../../../src/lib/import/contract.ts';
import { validSheets, workbookBytes } from '../../../../src/lib/server/import/test-workbook.ts';
import { ACCOUNTS } from '../scripts/accounts.mjs';

export const role = 'none';
export const launch = 'compose';

export async function run({ page, context, base, evidence, run, open, step, note }) {
	const { cookies } = JSON.parse(await readFile(join(run, 'session-before.json'), 'utf8'));
	await context.addCookies(cookies);
	await open('/admin/import');
	await expect(page, 'the session from before the upgrade').toHaveURL(`${base}/admin/import`);

	const viewer = await context.browser().newContext({
		extraHTTPHeaders: { 'cf-connecting-ip': '192.0.2.11' }
	});
	const login = await viewer.newPage();
	await open('/login', login);
	await login.locator('#email').fill(ACCOUNTS.viewer.email);
	await login.locator('#password').fill(ACCOUNTS.viewer.password);
	await login.getByRole('button', { name: 'เข้าระบบ' }).click();
	await login.waitForURL(`${base}/`);
	await viewer.close();
	note('signedInWith', ['a session from before', 'a password from before']);

	const importFile = async (file) => {
		await open('/admin/import');
		await page.locator('#file').setInputFiles(file);
		const confirm = page.getByRole('button', { name: /^ยืนยัน แทนที่/ });
		await expect(confirm).toBeVisible({ timeout: 60_000 });
		const replaces = await confirm.innerText();
		await confirm.click();
		await expect(page.getByRole('link', { name: 'ดูบนแผนที่' })).toBeVisible({ timeout: 60_000 });
		return replaces;
	};

	const original = join(run, 'before-upgrade.xlsx');
	const oldWorkbook = new ExcelJS.Workbook();
	await oldWorkbook.xlsx.readFile(original);
	const sheets = validSheets();
	const kinds = Object.keys(SHEET_PAIRS);
	const added = kinds.filter((kind) => !oldWorkbook.getWorksheet(SHEET_PAIRS[kind].list));
	note('kindsAdded', added);

	/** What the map shows of `kind` alone: the marker count and each place's list row and results. */
	const shown = async (kind) => {
		await open('/');
		const layers = page.locator('section[aria-labelledby="layers-heading"] li input[type="checkbox"]');
		for (let i = 0; i < kinds.length; i++) await layers.nth(i).setChecked(kinds[i] === kind);
		const { list, results } = SHEET_PAIRS[kind];
		await expect(page.locator('.place-marker')).toHaveCount(sheets[list].rows.length);
		const places = [];
		for (const [code, name] of sheets[list].rows) {
			const row = page.locator(`#list-${kind}`).getByRole('button', { name });
			const inList = await row.innerText();
			await row.click();
			const history = page.locator('section[aria-labelledby="history-heading"]');
			await expect(history.getByRole('heading', { name })).toBeVisible();
			const dated = history.locator('tbody tr');
			await expect(dated).toHaveCount(sheets[results].rows.filter((r) => r[0] === code).length);
			places.push({ inList, results: await dated.allInnerTexts() });
		}
		return places;
	};

	const before = {};
	if (added.length > 0) {
		const file = join(evidence, 'added-kinds.xlsx');
		const names = added.flatMap((kind) => Object.values(SHEET_PAIRS[kind]));
		await writeFile(file, await workbookBytes(Object.fromEntries(names.map((n) => [n, sheets[n]]))));
		note('addedKindsConfirm', await importFile(file));
		for (const kind of added) {
			before[kind] = await shown(kind);
			await step(`map-${kind}`);
		}
		note('addedKindsShown', before);
	}

	await open('/admin/import');
	const row = page
		.locator('section[aria-labelledby="history-heading"] tbody tr')
		.filter({ hasText: 'before-upgrade.xlsx' });
	const [download] = await Promise.all([
		page.waitForEvent('download'),
		row.getByRole('link', { name: 'ดาวน์โหลด' }).click()
	]);
	const downloaded = join(evidence, 'before-upgrade.xlsx');
	await download.saveAs(downloaded);
	const [stored, uploaded] = [await readFile(downloaded), await readFile(original)];
	expect(stored.equals(uploaded), 'the original stored before the upgrade').toBe(true);
	note('originalUnchanged', `${stored.length} bytes`);

	note('originalConfirm', await importFile(downloaded));
	await expect(row).toHaveCount(2);
	await step('original-imported-again');
	for (const kind of added) expect(await shown(kind), `${kind} after`).toEqual(before[kind]);
	await open('/');
	note('markersOfEveryKind', await page.locator('.place-marker').count());
	await step('map-every-kind');
}

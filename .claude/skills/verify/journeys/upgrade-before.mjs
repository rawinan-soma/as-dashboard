import { join } from 'node:path';
import { expect } from '@playwright/test';

export const role = 'admin';
export const launch = 'compose';

export async function run({ page, run, open, step }) {
	await open('/admin/import');
	await page.locator('#file').setInputFiles(join(run, 'before-upgrade.xlsx'));
	await page.getByRole('button', { name: /^ยืนยัน แทนที่/ }).click({ timeout: 60_000 });
	await expect(page.getByRole('link', { name: 'ดูบนแผนที่' })).toBeVisible({ timeout: 60_000 });
	await step('imported');
}

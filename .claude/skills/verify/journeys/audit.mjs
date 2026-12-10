import { expect } from '@playwright/test';

export const role = 'admin';

export async function run({ page, open, step, note }) {
	await open('/admin/audit');
	const rows = page.locator('tbody tr');
	const text = async (row) => (await row.innerText()).replace(/\s+/g, ' ').trim();
	const newestBefore = (await rows.count()) > 0 ? await text(rows.first()) : null;
	note('newestBefore', newestBefore);

	await open('/admin/users');
	const target = 'thanaphon.m@sso-mcr.example';
	const row = page.getByRole('row').filter({ has: page.getByRole('rowheader', { name: target }) });
	// Choosing the role a user already has writes no entry (FR-08), so flip it.
	const next = (await row.getByRole('combobox').inputValue()) === 'admin' ? 'viewer' : 'admin';
	await row.getByRole('combobox').selectOption(next);
	const confirm = page.getByRole('dialog');
	await step('confirm-role-change');
	await confirm.getByRole('button').filter({ hasNotText: 'ยกเลิก' }).first().click();
	await expect(row.getByRole('combobox')).toHaveValue(next);

	await open('/admin/audit');
	const newest = rows.first();
	await expect(newest).toContainText('เปลี่ยนบทบาท');
	await expect(newest).toContainText(target);
	await expect(newest).toContainText('admin@dev.local');
	note('newestAfter', await text(newest));
	if (newestBefore !== null)
		expect(await text(rows.nth(1)), 'earlier entry kept').toBe(newestBefore);
	await step('audit-after');
}

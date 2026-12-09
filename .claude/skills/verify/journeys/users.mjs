import { expect } from '@playwright/test';

export const role = 'admin';

export async function run({ page, context, base, open, step, note }) {
	const email = `verify-${Date.now()}@verify.example`;
	await open('/admin/users');
	await page.getByRole('button', { name: 'เพิ่มผู้ใช้' }).click();
	await page.locator('#add-email').fill(email);
	await page.locator('#add-realName').fill('ผู้ทดสอบ ตรวจสอบ');
	await page.locator('#add-agency').fill('หน่วยทดสอบ');
	await step('add-form');
	await page.getByRole('button', { name: 'เพิ่มและออกลิงก์' }).click();

	const dialog = page.getByRole('dialog');
	await expect(dialog).toContainText(email);
	const link = await dialog.getByRole('textbox').inputValue();
	expect(link).toMatch(new RegExp(`^${base}/setup/[A-Za-z0-9_-]{43}$`));
	note('setupLinkIssued', link.replace(/[^/]+$/, '<token>'));
	await step('link-dialog');
	await dialog.getByRole('button', { name: 'เสร็จ' }).click();

	const row = page.getByRole('row').filter({ has: page.getByRole('rowheader', { name: email }) });
	await expect(row).toHaveCount(1);
	note('statusBeforeSetup', (await row.locator('td').nth(3).innerText()).trim());

	const setup = await context.newPage();
	await open(new URL(link).pathname, setup);
	await setup.locator('#password').fill('verify-password-1234');
	await setup.locator('#confirm').fill('verify-password-1234');
	await step('setup-form', setup);
	await setup.getByRole('button', { name: 'ตั้งรหัสผ่าน' }).click();
	await setup.waitForURL(`${base}/login`);
	await step('login-after-setup', setup);

	await open(new URL(link).pathname, setup);
	await expect(setup.getByRole('heading', { name: 'ลิงก์นี้ใช้ไม่ได้แล้ว' })).toBeVisible();
	note('reusedLink', 'refused: ลิงก์นี้ใช้ไม่ได้แล้ว');
	await step('link-used-up', setup);

	await page.reload();
	await expect(row.locator('td').nth(3)).toHaveText('ตั้งรหัสผ่านแล้ว');
	note('statusAfterSetup', 'ตั้งรหัสผ่านแล้ว');
	await step('users-after-setup');
}

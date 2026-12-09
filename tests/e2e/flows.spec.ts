import { expect, test } from '@playwright/test';
import { ACCOUNTS } from './environment.ts';
import { signIn } from './sign-in.ts';

test('sign-in refuses a wrong password and lands on the map with the right one', async ({
	page
}) => {
	await page.goto('/admin/import');
	await expect(page).toHaveURL('/login');

	const { email, password } = ACCOUNTS.admin;
	await page.locator('#email').fill(email);
	await page.locator('#password').fill(`${password}-wrong`);
	await page.getByRole('button', { name: 'เข้าระบบ', exact: true }).click();
	await expect(page.locator('#refusal')).toHaveText('อีเมลหรือรหัสผ่านไม่ถูกต้อง');
	await expect(page.locator('#password')).toHaveValue('');

	await page.locator('#password').fill(password);
	await page.getByRole('button', { name: 'เข้าระบบ', exact: true }).click();
	await expect(page).toHaveURL('/');
	await expect(page.locator('[aria-label="แผนที่"]')).toBeVisible();
	await expect(page.locator('.place-marker').first()).toBeAttached();
});

test('a viewer is refused every admin page', async ({ page }) => {
	await signIn(page, 'viewer');
	for (const path of ['/admin/import', '/admin/users', '/admin/audit']) {
		const response = await page.goto(path);
		expect(response?.status(), path).toBe(403);
		await expect(page.getByText('หน้านี้สำหรับผู้ดูแลเท่านั้น').first()).toBeVisible();
	}
	const download = await page.request.get('/admin/import/template');
	expect(download.status()).toBe(403);
});

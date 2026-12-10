import { expect } from '@playwright/test';
import { ACCOUNTS } from '../scripts/accounts.mjs';

export const role = 'none';
export const expectedConsole = /status of 400/;

const REFUSAL = 'อีเมลหรือรหัสผ่านไม่ถูกต้อง';

export async function run({ page, base, open, step, note }) {
	await open('/admin/users');
	await expect(page).toHaveURL(`${base}/login`);
	note('pageWithoutSession', page.url());
	const template = await page.request.get(`${base}/admin/import/template`, { maxRedirects: 0 });
	expect(template.status(), 'template download without a session').toBe(401);
	const action = await page.request.post(`${base}/admin/users?/add`, {
		headers: { origin: base },
		form: { email: 'intruder@x.example', realName: 'x', agency: 'x', role: 'admin' },
		maxRedirects: 0
	});
	expect(action.status(), 'admin form action without a session').toBe(401);
	note('refusedWithoutSession', { template: template.status(), addUser: action.status() });
	await step('sign-in-page');

	const { email, password } = ACCOUNTS.admin;
	const submit = page.getByRole('button', { name: 'เข้าระบบ', exact: true });
	const attempt = async (tryEmail, tryPassword) => {
		await page.locator('#email').fill(tryEmail);
		await page.locator('#password').fill(tryPassword);
		await submit.click();
	};
	// The earlier refusal stays on screen while a request runs, so wait for the answer first.
	const refused = async () => {
		await expect(submit).toBeEnabled();
		await expect(page.locator('#password')).toHaveValue('');
		await expect(page.locator('#refusal')).toHaveText(REFUSAL);
	};

	await attempt(email, `${password}-wrong`);
	await refused();
	await step('wrong-password');
	await attempt('nobody@verify.example', password);
	await refused();
	await step('unknown-email');
	note('refusals', { wrongPassword: REFUSAL, unknownEmail: REFUSAL });

	await attempt(email.toUpperCase(), password);
	await page.waitForURL(`${base}/`);
	await expect(page.locator('[aria-label="แผนที่"]')).toBeVisible();
	const cookie = (await page.context().cookies()).find((c) => c.name === 'session');
	expect(cookie, 'session cookie').toMatchObject({ httpOnly: true, sameSite: 'Lax', path: '/' });
	note('signedInAs', email.toUpperCase());
	note('sessionCookie', { httpOnly: cookie.httpOnly, sameSite: cookie.sameSite, path: cookie.path });
	await step('signed-in-map');

	await page.context().addCookies([{ ...cookie, value: 'tampered' }]);
	await open('/');
	await expect(page).toHaveURL(`${base}/login`);
	note('tamperedCookie', page.url());
	await step('tampered-cookie');
}

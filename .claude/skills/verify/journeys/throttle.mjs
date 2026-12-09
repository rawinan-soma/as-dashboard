import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect } from 'playwright/test';
import { ACCOUNTS } from '../scripts/accounts.mjs';

export const role = 'none';
export const launch = 'built';
export const expectedConsole = /status of (400|429)/;

const REFUSAL = 'อีเมลหรือรหัสผ่านไม่ถูกต้อง';
const THROTTLED = 'เข้าระบบไม่สำเร็จหลายครั้งเกินไป รอ 15 นาทีแล้วลองใหม่';
const IP_A = '198.51.100.28';
const IP_B = '203.0.113.28';

export async function run({ page, context, base, run, open, step, note }) {
	const { email, password } = ACCOUNTS.viewer;
	const wrongPassword = `${password}-wrong-28`;
	const submit = page.getByRole('button', { name: 'เข้าระบบ', exact: true });
	const attempt = async (tryPassword) => {
		await page.locator('#email').fill(email);
		await page.locator('#password').fill(tryPassword);
		await submit.click();
		// The earlier refusal stays on screen while a request runs, so wait for the answer first.
		await expect(submit).toBeEnabled();
		await expect(page.locator('#password')).toHaveValue('');
	};
	const refusal = page.locator('#refusal');

	await context.setExtraHTTPHeaders({ 'cf-connecting-ip': IP_A });
	await open('/login');
	for (let i = 1; i <= 4; i += 1) {
		await attempt(wrongPassword);
		await expect(refusal, `failure ${i} from IP A`).toHaveText(REFUSAL);
	}
	await step('four-failures-from-a');
	await attempt(wrongPassword);
	await expect(refusal, 'the fifth failure blocks the pair').toHaveText(THROTTLED);
	await expect(page.locator('#email')).not.toHaveAttribute('aria-invalid', 'true');
	await expect(page.locator('#password')).not.toHaveAttribute('aria-invalid', 'true');
	note('fifthFailureFromA', await refusal.textContent());
	await step('fifth-failure-throttled');

	await attempt(password);
	await expect(page).toHaveURL(`${base}/login`);
	await expect(refusal, 'the right password from IP A while blocked').toHaveText(THROTTLED);
	note('rightPasswordFromA', await refusal.textContent());
	await step('right-password-still-throttled');

	await context.setExtraHTTPHeaders({ 'cf-connecting-ip': IP_B });
	await attempt(wrongPassword);
	await expect(refusal, 'the same account from IP B is not blocked').toHaveText(REFUSAL);
	note('wrongPasswordFromB', await refusal.textContent());
	await step('other-ip-not-blocked');
	await page.locator('#email').fill(email);
	await page.locator('#password').fill(password);
	await submit.click();
	await page.waitForURL(`${base}/`);
	await expect(page.locator('[aria-label="แผนที่"]')).toBeVisible();
	note('rightPasswordFromB', page.url());
	await step('signed-in-from-b');

	const log = await readFile(join(run, 'log'), 'utf8');
	const typed = log.split('\n').filter((line) => line.includes(email) || line.includes(wrongPassword));
	expect(typed, 'the log holds the one sign-in line and nothing typed into a refused form').toEqual([
		`sign-in: ${email}`
	]);
	note('logLinesWithTheEmail', typed);
}

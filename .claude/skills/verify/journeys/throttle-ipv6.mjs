import { expect } from '@playwright/test';
import { ACCOUNTS } from '../scripts/accounts.mjs';

export const role = 'none';
export const launch = ['built', 'compose'];
export const expectedConsole = /status of (400|429)/;

const REFUSAL = 'อีเมลหรือรหัสผ่านไม่ถูกต้อง';
const THROTTLED = 'เข้าระบบไม่สำเร็จหลายครั้งเกินไป รอ 15 นาทีแล้วลองใหม่';
// A fresh made-up /64 (2001:db8::/32, reserved for documentation) per run, so the journey passes
// again on the same instance after an earlier run blocked its /64. Its fourth group is even, so
// the next /64 (fourth group + 1) belongs to this run alone.
const STAMP = Math.floor(Date.now() / 1000);
const HI = (STAMP >>> 15).toString(16);
const LO = ((STAMP & 0x7fff) * 2).toString(16);
const NEXT_LO = ((STAMP & 0x7fff) * 2 + 1).toString(16);
const pad = (group) => group.padStart(4, '0');
// Five spellings of five addresses in that /64, then one more address in it.
const IN_NET = [
	`2001:db8:${HI}:${LO}::1`,
	`2001:db8:${HI}:${LO}::2`.toUpperCase(),
	`2001:0db8:${pad(HI)}:${pad(LO)}:0:0:0:3`,
	`2001:db8:${HI}:${LO}:ffff::4`,
	`2001:db8:${HI}:${LO}:abcd:ef01:2345:6789`
];
const ALSO_IN_NET = `2001:db8:${HI}:${LO}::77`;
const OTHER_NET = `2001:db8:${HI}:${NEXT_LO}::1`;

export async function run({ page, context, base, serverLog, open, step, note }) {
	const { email, password } = ACCOUNTS.viewer;
	const wrongPassword = `${password}-wrong-46-${STAMP}`;
	const submit = page.getByRole('button', { name: 'เข้าระบบ', exact: true });
	const attempt = async (ip, tryPassword) => {
		await context.setExtraHTTPHeaders({ 'cf-connecting-ip': ip });
		await page.locator('#email').fill(email);
		await page.locator('#password').fill(tryPassword);
		await submit.click();
		// The earlier refusal stays on screen while a request runs, so wait for the answer first.
		await expect(submit).toBeEnabled();
		await expect(page.locator('#password')).toHaveValue('');
	};
	const refusal = page.locator('#refusal');
	note('addressesInOneNet', IN_NET);

	await open('/login');
	for (const ip of IN_NET.slice(0, 4)) {
		await attempt(ip, wrongPassword);
		await expect(refusal, `a failure from ${ip}`).toHaveText(REFUSAL);
	}
	await step('four-failures-from-four-addresses');
	await attempt(IN_NET[4], wrongPassword);
	await expect(refusal, 'the fifth failure in the /64 blocks the account there').toHaveText(
		THROTTLED
	);
	note('fifthFailureInTheNet', await refusal.textContent());
	await step('fifth-failure-throttled');

	await attempt(ALSO_IN_NET, password);
	await expect(page).toHaveURL(`${base}/login`);
	await expect(refusal, 'the right password from another address in the /64').toHaveText(
		THROTTLED
	);
	note('rightPasswordFromTheNet', await refusal.textContent());
	await step('right-password-in-the-net-throttled');

	await attempt(OTHER_NET, wrongPassword);
	await expect(refusal, 'the same account from the next /64 is not blocked').toHaveText(REFUSAL);
	note('wrongPasswordFromOtherNet', await refusal.textContent());
	await context.setExtraHTTPHeaders({ 'cf-connecting-ip': OTHER_NET });
	await page.locator('#email').fill(email);
	await page.locator('#password').fill(password);
	await submit.click();
	await page.waitForURL(`${base}/`);
	await expect(page.locator('[aria-label="แผนที่"]')).toBeVisible();
	note('rightPasswordFromOtherNet', page.url());
	await step('signed-in-from-other-net');

	const typed = (await serverLog()).split('\n').filter((line) => line.includes(wrongPassword));
	expect(typed, 'the log holds nothing typed into a refused form').toEqual([]);
}

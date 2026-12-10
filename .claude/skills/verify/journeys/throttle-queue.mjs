import { expect } from '@playwright/test';
import { ACCOUNTS } from '../scripts/accounts.mjs';

export const role = 'none';
export const launch = ['built', 'compose'];

const QUEUE_FULL = 'เข้าระบบไม่สำเร็จหลายครั้งเกินไป รอ 1 นาทีแล้วลองใหม่';
const IP_BLOCKED = 'เข้าระบบไม่สำเร็จหลายครั้งเกินไป รอ 15 นาทีแล้วลองใหม่';
const IP_A = '198.51.100.45';
const IP_B = '203.0.113.45';
const FLOOD = 18;
const IP_LIMIT = 20;
const WRONG = 'flood-wrong-45';

export async function run({ page, context, base, serverLog, open, step, note }) {
	const post = (email, ip) =>
		context.request.post(`${base}/login`, {
			form: { email, password: WRONG },
			headers: { accept: 'text/html', origin: base, 'cf-connecting-ip': ip },
			maxRedirects: 0
		});
	const answer = async (response) => ({ status: response.status(), body: await response.text() });

	const flood = await Promise.all(
		Array.from({ length: FLOOD }, (_, i) => post(`flood-${i}@sso-test.example`, IP_A).then(answer))
	);
	const turnedAway = flood.filter((r) => r.status === 429);
	const checked = flood.filter((r) => r.status === 400);
	note('floodStatuses', flood.map((r) => r.status));
	expect(checked.length + turnedAway.length, 'every flooded attempt is refused or throttled').toBe(
		FLOOD
	);
	expect(turnedAway.length, 'the queue turns some of the flood away').toBeGreaterThan(0);
	expect(checked.length, 'the first attempt and the 10 behind it are checked').toBeGreaterThanOrEqual(
		11
	);
	for (const { body } of turnedAway) expect(body, 'a turned-away attempt waits 1 minute').toContain(QUEUE_FULL);

	const before = [];
	for (let i = checked.length; i < IP_LIMIT - 1; i += 1) {
		before.push((await post(`after-${i}@sso-test.example`, IP_A)).status());
	}
	note('statusesUntilTheIpLimit', before);
	expect(
		before.every((status) => status === 400),
		'only the checked attempts counted, so IP A is not blocked before its 20th failure'
	).toBe(true);
	const last = await answer(await post('after-last@sso-test.example', IP_A));
	expect(last.status, 'the 20th failure from IP A blocks it').toBe(429);
	expect(last.body).toContain(IP_BLOCKED);
	note('twentiethFailure', last.status);

	const { email, password } = ACCOUNTS.viewer;
	await context.setExtraHTTPHeaders({ 'cf-connecting-ip': IP_B });
	await open('/login');
	await page.locator('#email').fill(email);
	await page.locator('#password').fill(password);
	await page.getByRole('button', { name: 'เข้าระบบ', exact: true }).click();
	await page.waitForURL(`${base}/`);
	await expect(page.locator('[aria-label="แผนที่"]')).toBeVisible();
	note('signedInFromB', page.url());
	await step('signed-in-from-b');

	const log = await serverLog();
	const typed = log.split('\n').filter((line) => /flood-|after-/.test(line) || line.includes(WRONG));
	expect(typed, 'the log holds nothing typed into a refused or throttled form').toEqual([]);
	note('logLinesWithTypedText', typed.length);
}

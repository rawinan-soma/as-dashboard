import { expect } from '@playwright/test';

export const role = 'viewer';
export const expectedConsole = /status of 403/;

const ADMIN_PAGES = ['/admin/users', '/admin/import', '/admin/audit', '/%61dmin/users'];

export async function run({ page, base, open, step, note }) {
	for (const path of ADMIN_PAGES) {
		const response = await open(path);
		expect(response?.status(), `${path} status`).toBe(403);
		await expect(page.getByText('หน้านี้สำหรับผู้ดูแลเท่านั้น').first()).toBeVisible();
	}
	note('pagesRefused', ADMIN_PAGES);
	await step('refused-page');

	const action = await page.request.post(`${base}/admin/users?/add`, {
		headers: { origin: base },
		form: { email: 'intruder@x.example', realName: 'x', agency: 'x', role: 'admin' }
	});
	expect(action.status(), 'form action status').toBe(403);
	expect(await action.text(), 'refused by the role guard, not by CSRF').not.toContain('Cross-site');
	const download = await page.request.get(`${base}/admin/import/template`);
	expect(download.status(), 'template endpoint status').toBe(403);
	note('actionAndEndpointRefused', { addUser: action.status(), template: download.status() });
}

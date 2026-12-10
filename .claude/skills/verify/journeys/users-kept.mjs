import { expect } from '@playwright/test';
import { CHANGES } from './users-changes.mjs';

export const role = 'admin';

/** Run after `users-changes` and `restart.sh`: the changes come back from PostgreSQL. */
export async function run({ page, open, step, note }) {
	await open('/admin/users');
	const rowOf = (email) =>
		page.getByRole('row').filter({ has: page.getByRole('rowheader', { name: email }) });

	await expect(rowOf(CHANGES.added), 'the added user is kept').toHaveCount(1);
	await expect(rowOf(CHANGES.added).locator('td').nth(3)).toContainText('รอตั้งรหัสผ่าน');
	await expect(rowOf(CHANGES.linked).locator('td').nth(3)).toContainText('ลิงก์ใช้ได้ถึง');
	await expect(rowOf(CHANGES.removed), 'the removed user stays removed').toHaveCount(0);
	await expect(rowOf(CHANGES.promoted).getByRole('combobox')).toHaveValue('admin');
	await expect(rowOf(CHANGES.edited).locator('td').nth(0)).toHaveText(CHANGES.editedName);
	await expect(rowOf(CHANGES.edited).locator('td').nth(1)).toHaveText(CHANGES.editedAgency);
	note('linkedStatus', (await rowOf(CHANGES.linked).locator('td').nth(3).innerText()).replace(/\s+/g, ' '));
	await step('users-after-restart');

	await open('/admin/audit');
	const rows = page.locator('tbody tr');
	const entries = (await rows.allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
	note('auditEntries', entries);
	const audited = [
		['เปลี่ยนบทบาท', CHANGES.promoted],
		['ลบผู้ใช้', CHANGES.removed],
		['ออกลิงก์ตั้งรหัสผ่าน', CHANGES.linked],
		['เพิ่มผู้ใช้', CHANGES.added]
	];
	expect(entries, 'one entry per audited change, and none for the edit').toHaveLength(
		audited.length
	);
	audited.forEach(([label, email], i) => {
		expect(entries[i]).toContain(label);
		expect(entries[i]).toContain(email);
	});
	await step('audit-after-restart');
}

import { expect } from '@playwright/test';

export const role = 'admin';

/** Seed users this journey changes; `users-kept` checks the same ones after a restart. */
export const CHANGES = {
	added: 'kept@verify.example',
	linked: 'thanaphon.m@sso-mcr.example',
	removed: 'nongluck.t@rpst-rk.example',
	promoted: 'anucha.p@sso-wcr.example',
	edited: 'sakchai.w@ssj-cr.example',
	editedName: 'ศักดิ์ชัย ตรวจสอบ',
	editedAgency: 'หน่วยตรวจสอบ'
};

export async function run({ page, open, step, note }) {
	await open('/admin/users');
	const rowOf = (email) =>
		page.getByRole('row').filter({ has: page.getByRole('rowheader', { name: email }) });
	if ((await rowOf(CHANGES.removed).count()) === 0) {
		throw new Error(`${CHANGES.removed} is gone already: relaunch for the seed users`);
	}
	const dialog = page.getByRole('dialog');

	await page.getByRole('button', { name: 'เพิ่มผู้ใช้' }).click();
	await page.locator('#add-email').fill(CHANGES.added);
	await page.locator('#add-realName').fill('ผู้ทดสอบ คงอยู่');
	await page.locator('#add-agency').fill('หน่วยทดสอบ');
	await page.getByRole('button', { name: 'เพิ่มและออกลิงก์' }).click();
	await expect(dialog).toContainText(CHANGES.added);
	await step('added');
	await dialog.getByRole('button', { name: 'เสร็จ' }).click();
	await expect(rowOf(CHANGES.added)).toHaveCount(1);

	const linked = rowOf(CHANGES.linked);
	await expect(linked.locator('td').nth(3)).toContainText('ไม่มีลิงก์');
	await linked.getByRole('button', { name: `การทำงานกับ ${CHANGES.linked}` }).click();
	await page.getByRole('menuitem', { name: /ออกลิงก์ใหม่/ }).click();
	await expect(dialog).toContainText(CHANGES.linked);
	await step('link-issued');
	await dialog.getByRole('button', { name: 'เสร็จ' }).click();
	await expect(linked.locator('td').nth(3)).toContainText('ลิงก์ใช้ได้ถึง');
	note('linkedStatus', (await linked.locator('td').nth(3).innerText()).replace(/\s+/g, ' '));

	await rowOf(CHANGES.removed)
		.getByRole('button', { name: `การทำงานกับ ${CHANGES.removed}` })
		.click();
	await page.getByRole('menuitem', { name: /ลบผู้ใช้/ }).click();
	await step('confirm-remove');
	await dialog.getByRole('button', { name: 'ลบผู้ใช้' }).click();
	await expect(rowOf(CHANGES.removed)).toHaveCount(0);

	const promoted = rowOf(CHANGES.promoted);
	await promoted.getByRole('combobox').selectOption('admin');
	await dialog.getByRole('button', { name: 'เปลี่ยนเป็นผู้ดูแล' }).click();
	await expect(dialog).toHaveCount(0);
	await expect(promoted.getByRole('combobox')).toHaveValue('admin');

	const edited = rowOf(CHANGES.edited);
	await edited.getByRole('button', { name: `แก้ชื่อและหน่วยงานของ ${CHANGES.edited}` }).click();
	await edited.locator('input[name="realName"]').fill(CHANGES.editedName);
	await edited.locator('input[name="agency"]').fill(CHANGES.editedAgency);
	await edited.getByRole('button', { name: 'บันทึก' }).click();
	await expect(edited.locator('td').nth(0)).toHaveText(CHANGES.editedName);
	await step('users-after-changes');
	note('changed', CHANGES);
}

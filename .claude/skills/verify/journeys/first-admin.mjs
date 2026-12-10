import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { expect } from '@playwright/test';

export const role = 'none';
export const users = 'none';

const EMAIL = 'first.admin@verify.example';
const PASSWORD = 'verify-first-admin-1234';
const masked = (link) => link.replace(/[^/]+$/, '<token>');

export async function run({ page, context, base, run, mode, open, step, note }) {
	// The operator's command, as it runs in the app container: plain Node, ORIGIN and DATABASE_URL.
	// A --compose launch runs it inside the app container, with the container's own environment.
	const script = 'src/lib/server/db/cli/create-admin.ts';
	const project = mode === 'compose' && (await readFile(join(run, 'project'), 'utf8')).trim();
	const invocation = project
		? { file: 'docker', args: ['compose', '-p', project, 'exec', '-T', 'app', 'node', script] }
		: {
				file: process.execPath,
				args: [script],
				env: {
					ORIGIN: base,
					DATABASE_URL: (await readFile(join(run, 'database'), 'utf8')).trim()
				}
			};
	const command = async (email) => {
		try {
			const { stdout, stderr } = await promisify(execFile)(
				invocation.file,
				[...invocation.args, email],
				{ env: { ...process.env, ...invocation.env } }
			);
			return { code: 0, stdout, stderr };
		} catch (failed) {
			return { code: failed.code, stdout: failed.stdout, stderr: failed.stderr };
		}
	};
	const linkFrom = (answer) => {
		expect(answer.code, answer.stderr).toBe(0);
		expect(answer.stdout).toMatch(new RegExp(`^${base}/setup/[A-Za-z0-9_-]{43}\\n$`));
		const link = answer.stdout.trim();
		expect(answer.stderr).not.toContain(link.split('/').at(-1));
		return link;
	};

	const created = await command(EMAIL);
	const first = linkFrom(created);
	note('created', { stdout: masked(first), stderr: created.stderr.trim() });

	const refused = await command('second.admin@verify.example');
	expect(refused).toMatchObject({ code: 1, stdout: '' });
	note('secondEmailRefused', refused.stderr.trim());

	const reissued = await command(EMAIL);
	const second = linkFrom(reissued);
	expect(second).not.toBe(first);
	note('reissued', { stdout: masked(second), stderr: reissued.stderr.trim() });

	await open(new URL(first).pathname);
	await expect(page.getByRole('heading', { name: 'ลิงก์นี้ใช้ไม่ได้แล้ว' })).toBeVisible();
	note('firstLink', 'refused: ลิงก์นี้ใช้ไม่ได้แล้ว');
	await step('old-link-refused');

	await open(new URL(second).pathname);
	await page.locator('#password').fill(PASSWORD);
	await page.locator('#confirm').fill(PASSWORD);
	await step('setup-form');
	await page.getByRole('button', { name: 'ตั้งรหัสผ่าน' }).click();
	await page.waitForURL(`${base}/login`);

	await page.locator('#email').fill(EMAIL);
	await page.locator('#password').fill(PASSWORD);
	await page.getByRole('button', { name: 'เข้าระบบ', exact: true }).click();
	await page.waitForURL(`${base}/`);
	await step('signed-in');

	await open('/admin/users');
	const row = page.getByRole('row').filter({ has: page.getByRole('rowheader', { name: EMAIL }) });
	await expect(row).toHaveCount(1);
	await expect(row.locator('td').nth(3)).toHaveText('ตั้งรหัสผ่านแล้ว');
	note('usersPage', `${EMAIL}: ${(await row.innerText()).replace(/\s+/g, ' ').trim()}`);
	await expect(page.getByRole('rowheader')).toHaveCount(1);
	await step('users-page');

	await open('/admin/audit');
	await expect(page.getByText('ยังไม่มีการกระทำของผู้ดูแล')).toBeVisible();
	note('auditLog', 'empty: ยังไม่มีการกระทำของผู้ดูแล');
	await step('audit-empty');
	void context;
}

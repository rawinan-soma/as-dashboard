import { beforeEach, describe, expect, it } from 'vitest';
import { appendAudit, auditPage, resetAuditLog } from './audit-log';

const AT = new Date('2026-03-01T02:00:00.000Z');

async function appendMany(count: number): Promise<void> {
	for (let i = 1; i <= count; i++) {
		await appendAudit('admin@dev.local', AT, {
			action: 'issue_link',
			targetEmail: `u${i}@x.example`
		});
	}
}

const targets = async (page: number) =>
	(await auditPage(page))!.entries.map((entry) =>
		'targetEmail' in entry ? entry.targetEmail : null
	);

beforeEach(resetAuditLog);

describe('audit log (FR-24, SC-07)', () => {
	it('starts empty with one page', async () => {
		expect(await auditPage(1)).toEqual({ entries: [], page: 1, pageCount: 1, total: 0 });
		expect(await auditPage(2)).toBeNull();
	});

	it('keeps who, what and when, with ids counting up from 1', async () => {
		const first = await appendAudit('kanokwan.s@ssj-cr.example', AT, {
			action: 'change_role',
			targetEmail: 'prasert.j@sso-wc.example',
			role: 'admin'
		});
		const second = await appendAudit('admin@dev.local', AT, {
			action: 'import',
			fileName: 'รอบ 2.xlsx',
			kinds: ['village', 'water']
		});
		expect(first).toEqual({
			id: 1,
			actor: 'kanokwan.s@ssj-cr.example',
			at: '2026-03-01T02:00:00.000Z',
			action: 'change_role',
			targetEmail: 'prasert.j@sso-wc.example',
			role: 'admin'
		});
		expect(second.id).toBe(2);
		expect((await auditPage(1))!.entries).toEqual([second, first]);
	});

	it('fits exactly 50 entries on one page', async () => {
		await appendMany(50);
		expect(await auditPage(1)).toMatchObject({ page: 1, pageCount: 1, total: 50 });
		expect(await targets(1)).toHaveLength(50);
		expect(await auditPage(2)).toBeNull();
	});

	it('puts the 51st entry first on page 1 and the oldest alone on page 2', async () => {
		await appendMany(51);
		expect(await auditPage(1)).toMatchObject({ pageCount: 2, total: 51 });
		expect((await targets(1))[0]).toBe('u51@x.example');
		expect((await targets(1)).at(-1)).toBe('u2@x.example');
		expect(await targets(2)).toEqual(['u1@x.example']);
	});

	it('pages 132 entries newest first as 50, 50 and 32', async () => {
		await appendMany(132);
		expect(await auditPage(3)).toMatchObject({ page: 3, pageCount: 3, total: 132 });
		expect(await targets(1)).toHaveLength(50);
		expect((await targets(2))[0]).toBe('u82@x.example');
		expect((await targets(2)).at(-1)).toBe('u33@x.example');
		expect(await targets(3)).toHaveLength(32);
		expect((await targets(3)).at(-1)).toBe('u1@x.example');
	});

	it('has no page outside 1 to pageCount, nor a fractional one', async () => {
		await appendMany(132);
		for (const page of [0, -1, 4, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
			expect(await auditPage(page)).toBeNull();
		}
	});
});

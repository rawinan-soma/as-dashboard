import { isHttpError } from '@sveltejs/kit';
import { beforeEach, describe, expect, it } from 'vitest';
import { appendAudit } from '$lib/server/audit-log';
import { db } from '$lib/server/db/client';
import { useTestDatabase } from '$lib/server/db/test-database';
import { load } from './+page.server';

type LoadEvent = Parameters<typeof load>[0];

const visit = (search: string) =>
	load({ url: new URL(`https://map.example.org/admin/audit${search}`) } as LoadEvent);

async function statusOf(search: string): Promise<number> {
	try {
		await visit(search);
	} catch (thrown) {
		if (isHttpError(thrown)) return thrown.status;
		throw thrown;
	}
	return 200;
}

useTestDatabase();

beforeEach(async () => {
	for (let i = 1; i <= 51; i++) {
		await appendAudit(
			db(),
			{ actor: 'admin@dev.local', now: new Date() },
			{
				action: 'issue_link',
				targetEmail: `u${i}@x.example`
			}
		);
	}
});

describe('audit page load (SC-07)', () => {
	it('shows page 1 when no page is asked for', async () => {
		expect(await visit('')).toMatchObject({ page: 1, pageCount: 2, total: 51 });
		expect((await visit('')).entries[0].id).toBe(51);
	});

	it('shows the page asked for', async () => {
		expect(await visit('?page=2')).toMatchObject({ page: 2, entries: [{ id: 1 }] });
	});

	it('answers 404 for a page past the end or not written as a plain whole number', async () => {
		const searches = ['?page=3', '?page=0', '?page=-1', '?page=1.5', '?page=01', '?page='];
		for (const search of [...searches, '?page=99999999999999999999']) {
			expect(await statusOf(search), search).toBe(404);
		}
	});
});

import { isActionFailure } from '@sveltejs/kit';
import { beforeEach, describe, expect, it } from 'vitest';
import { auditPage, resetAuditLog } from '$lib/server/audit-log';
import { loadMapData } from '$lib/server/map-data';
import { resetStore } from '$lib/server/data-store';
import { validSheets, workbookBytes } from '$lib/server/import/test-workbook';
import { actions, load } from './+page.server';
import { GET as download } from './[id=integer]/+server';
import { GET as template } from './template/+server';

type ActionEvent = Parameters<typeof actions.check>[0];
type DownloadEvent = Parameters<typeof download>[0];

async function post(action: 'check' | 'import', fileName: string, bytes: Uint8Array) {
	const form = new FormData();
	form.set('file', new File([bytes.slice()], fileName));
	const request = new Request('http://local/admin/import', { method: 'POST', body: form });
	const event = { request, locals: { role: 'admin', email: 'admin@test.local' } } as ActionEvent;
	const result = await actions[action](event);
	return isActionFailure(result) ? Object.assign({ status: result.status }, result.data) : result;
}

const pageData = async () => (await load())!;

beforeEach(() => {
	resetStore();
	resetAuditLog();
});

describe('import page', () => {
	it('checks, then imports on confirm, then lists and serves the original file', async () => {
		const { village, village_screening } = validSheets();
		const bytes = await workbookBytes({ village, village_screening });
		const fileName = 'ผลตรวจ (รอบ 2).xlsx';

		expect(await post('check', fileName, bytes)).toEqual({
			step: 'ready',
			fileName,
			replaces: [{ kind: 'village', count: { places: 2, results: 3 } }]
		});
		expect((await pageData()).history).toEqual([]);

		expect(await post('import', fileName, bytes)).toEqual({
			step: 'done',
			fileName,
			replaced: ['village']
		});
		const { current, history } = await pageData();
		expect(current.map((k) => k.kind)).toEqual(['village', 'water', 'aquatic_animal', 'sediment']);
		expect(current[0].count).toEqual({ places: 2, results: 3 });
		expect(current[1].importedAt).toBeNull();
		expect(history).toMatchObject([
			{ id: 1, fileName, kinds: ['village'], importedBy: 'admin@test.local' }
		]);
		expect((await loadMapData()).villages.map((v) => v.code)).toEqual(['88000001', '88000002']);
		expect((await auditPage(1))!.entries).toMatchObject([
			{ id: 1, actor: 'admin@test.local', action: 'import', fileName, kinds: ['village'] }
		]);

		const response = await download({ params: { id: '1' } } as DownloadEvent);
		expect(new Uint8Array(await response.arrayBuffer())).toEqual(bytes);
		expect(response.headers.get('content-disposition')).toBe(
			`attachment; filename="______ (___ 2).xlsx"; filename*=UTF-8''${encodeURIComponent('ผลตรวจ ')}%28${encodeURIComponent('รอบ 2')}%29.xlsx`
		);
	});

	it('imports nothing from a file with a bad row, even when asked to import', async () => {
		const sheets = validSheets();
		sheets.water.rows[0][2] = 'สูง';
		const outcome = await post('import', 'bad.xlsx', await workbookBytes(sheets));
		expect(outcome).toMatchObject({
			status: 400,
			step: 'invalid',
			issueCount: 1,
			groups: [{ sheet: 'water', column: 'result', rows: [3] }]
		});
		expect((await pageData()).history).toEqual([]);
		expect((await pageData()).current.every((k) => k.importedAt === null)).toBe(true);
		expect((await auditPage(1))!.total).toBe(0);
	});

	it('rejects a request with no file', async () => {
		const request = new Request('http://local/admin/import', {
			method: 'POST',
			body: new FormData()
		});
		const result = await actions.check({ request } as ActionEvent);
		expect(isActionFailure(result) && result.data).toMatchObject({
			step: 'rejected',
			fileName: ''
		});
	});

	it('answers 404 for an unknown import id', async () => {
		const unknown = async () => download({ params: { id: '7' } } as DownloadEvent);
		await expect(unknown()).rejects.toMatchObject({
			status: 404
		});
	});

	it('serves the blank template as import-template.xlsx', async () => {
		const response = await template({} as Parameters<typeof template>[0]);
		expect(response.headers.get('content-disposition')).toContain('import-template.xlsx');
		expect((await response.arrayBuffer()).byteLength).toBeGreaterThan(0);
	});
});

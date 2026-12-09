import { fail } from '@sveltejs/kit';
import { bangkokDate } from '$lib/domain/dates';
import { DATA_KINDS } from '$lib/domain/model';
import type { ImportOutcome, ImportPageData } from '$lib/import/contract';
import { appendAudit } from '$lib/server/audit-log';
import { currentKinds, importHistory, replaceKinds } from '$lib/server/data-store';
import type { CheckResult } from '$lib/server/import/check';
import { checkFile } from '$lib/server/import/check-file';
import type { Actions, PageServerLoad } from './$types';

export const load = (async (): Promise<ImportPageData> => ({
	current: await currentKinds(),
	history: await importHistory(),
	source: 'fixture'
})) satisfies PageServerLoad;

type Checked =
	| { outcome: Exclude<ImportOutcome, { step: 'ready' | 'done' }> }
	| { fileName: string; bytes: Uint8Array; ready: Extract<CheckResult, { step: 'ready' }> };

/** Reads the `file` field and checks it; the `import` action checks again rather than trust `check`. */
async function readAndCheck(request: Request): Promise<Checked> {
	const file = (await request.formData()).get('file');
	if (!(file instanceof File) || (file.size === 0 && file.name === '')) {
		return { outcome: { step: 'rejected', fileName: '', message: 'ยังไม่ได้เลือกไฟล์' } };
	}
	const bytes = new Uint8Array(await file.arrayBuffer());
	const result = await checkFile(file.name, bytes, bangkokDate(new Date()));
	switch (result.step) {
		case 'rejected':
			return { outcome: { step: 'rejected', fileName: file.name, message: result.message } };
		case 'invalid':
			return {
				outcome: {
					step: 'invalid',
					fileName: file.name,
					issueCount: result.groups.reduce((sum, group) => sum + group.rows.length, 0),
					groups: result.groups
				}
			};
		case 'ready':
			return { fileName: file.name, bytes, ready: result };
	}
}

export const actions = {
	check: async ({ request }) => {
		const checked = await readAndCheck(request);
		if ('outcome' in checked) return fail(400, checked.outcome);
		const { data } = checked.ready;
		return {
			step: 'ready',
			fileName: checked.fileName,
			replaces: DATA_KINDS.flatMap((kind) => {
				const rows = data[kind];
				return rows
					? [{ kind, count: { places: rows.places.length, results: rows.results.length } }]
					: [];
			})
		} satisfies ImportOutcome;
	},

	import: async ({ request, locals }) => {
		const checked = await readAndCheck(request);
		if ('outcome' in checked) return fail(400, checked.outcome);
		const now = new Date();
		try {
			const record = await replaceKinds({
				fileName: checked.fileName,
				content: checked.bytes,
				data: checked.ready.data,
				importedBy: locals.email,
				now,
				audit: ({ fileName, kinds }) =>
					appendAudit(locals.email, now, { action: 'import', fileName, kinds: [...kinds] })
			});
			return {
				step: 'done',
				fileName: checked.fileName,
				replaced: record.kinds
			} satisfies ImportOutcome;
		} catch (cause) {
			console.error('Import failed while saving', cause);
			return fail(400, {
				step: 'failed',
				fileName: checked.fileName,
				message: 'บันทึกข้อมูลไม่สำเร็จ ข้อมูลเดิมยังอยู่ครบ ลองนำเข้าอีกครั้ง'
			} satisfies ImportOutcome);
		}
	}
} satisfies Actions;

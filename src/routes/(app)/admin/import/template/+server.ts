import { buildTemplate } from '$lib/server/import/template';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async () =>
	new Response(await buildTemplate(), {
		headers: {
			'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
			'Content-Disposition': 'attachment; filename="import-template.xlsx"'
		}
	});

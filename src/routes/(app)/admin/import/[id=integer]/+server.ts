import { error } from '@sveltejs/kit';
import { storedImport } from '$lib/server/data-store';
import type { RequestHandler } from './$types';

/** RFC 6266 with an RFC 5987 `filename*` so Thai file names survive; `filename` is the ASCII fallback. */
function contentDisposition(fileName: string): string {
	const ascii = fileName.replace(/[^\x20-\x7e]|["\\]/g, '_');
	const encoded = encodeURIComponent(fileName).replace(
		/['()*]/g,
		(c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`
	);
	return `attachment; filename="${ascii}"; filename*=UTF-8''${encoded}`;
}

export const GET: RequestHandler = async ({ params }) => {
	const stored = await storedImport(Number(params.id));
	if (!stored) error(404, 'ไม่พบไฟล์นี้');
	return new Response(stored.content.slice(), {
		headers: {
			'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
			'Content-Disposition': contentDisposition(stored.fileName)
		}
	});
};

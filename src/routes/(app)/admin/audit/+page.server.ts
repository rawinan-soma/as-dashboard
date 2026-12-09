import { error } from '@sveltejs/kit';
import type { AuditPageData } from '$lib/audit/contract';
import { auditPage } from '$lib/server/audit-log';
import type { PageServerLoad } from './$types';

export const load = (({ url }): AuditPageData => {
	const param = url.searchParams.get('page');
	const data = param === null ? auditPage(1) : /^[1-9]\d*$/.test(param) && auditPage(Number(param));
	if (!data) error(404, 'ไม่มีหน้านี้ในบันทึกการกระทำ');
	return data;
}) satisfies PageServerLoad;

import { error, redirect, type Handle } from '@sveltejs/kit';
import { appConfig, assertValidConfig } from '$lib/config';
import { passesHook } from '$lib/server/admin-guard';
import { requireDatabaseUrl } from '$lib/server/db/client';
import { SESSION_COOKIE, validateSession } from '$lib/server/session';
import { withoutSession } from '$lib/server/session-guard';

assertValidConfig(appConfig);
requireDatabaseUrl();

/** Route ids that have a `+server.ts`, such as `/(app)/admin/import/[id=integer]`. */
const endpointRouteIds = new Set(
	Object.keys(import.meta.glob('/src/routes/**/+server.ts')).map(
		(file) => file.slice('/src/routes'.length, -'/+server.ts'.length) || '/'
	)
);

/** The Session guard (FR-03): every request is checked, and the user and role are read fresh. */
export const handle: Handle = async ({ event, resolve }) => {
	const routeId = event.route.id;
	const isEndpoint = routeId !== null && endpointRouteIds.has(routeId);
	const { method } = event.request;

	const token = event.cookies.get(SESSION_COOKIE);
	const user = token ? await validateSession(token, new Date()) : null;
	if (token && !user) event.cookies.delete(SESSION_COOKIE, { path: '/' });
	event.locals.user = user;

	if (!user) {
		const decision = withoutSession({ routeId, method, isEndpoint });
		if (decision === 'sign-in') redirect(303, '/login');
		if (decision === 'refuse') error(401, 'เข้าระบบก่อนใช้หน้านี้');
	} else if (
		!passesHook({
			routeId,
			role: user.role,
			method,
			isEndpoint,
			isDataRequest: event.isDataRequest
		})
	) {
		error(403, 'หน้านี้สำหรับผู้ดูแลเท่านั้น');
	}
	return resolve(event);
};

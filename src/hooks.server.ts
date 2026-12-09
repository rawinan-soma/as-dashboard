import { error, type Handle } from '@sveltejs/kit';
import { dev } from '$app/environment';
import { env } from '$env/dynamic/private';
import { appConfig, assertValidConfig } from '$lib/config';
import { passesHook } from '$lib/server/admin-guard';
import { requireDatabaseUrl } from '$lib/server/db/client';

assertValidConfig(appConfig);
requireDatabaseUrl();

/** Route ids that have a `+server.ts`, such as `/(app)/admin/import/[id=integer]`. */
const endpointRouteIds = new Set(
	Object.keys(import.meta.glob('/src/routes/**/+server.ts')).map(
		(file) => file.slice('/src/routes'.length, -'/+server.ts'.length) || '/'
	)
);

export const handle: Handle = async ({ event, resolve }) => {
	// No sign-in yet: every visitor is a viewer until the session guard exists (FR-03).
	// In development only, DEV_ROLE=admin opens the admin pages.
	event.locals.role = dev && env.DEV_ROLE === 'admin' ? 'admin' : 'viewer';
	event.locals.email = dev ? (env.DEV_EMAIL ?? 'admin@dev.local') : '';
	const routeId = event.route.id;
	const isEndpoint = routeId !== null && endpointRouteIds.has(routeId);
	const { method } = event.request;
	const { role } = event.locals;
	if (!passesHook({ routeId, role, method, isEndpoint, isDataRequest: event.isDataRequest })) {
		error(403, 'หน้านี้สำหรับผู้ดูแลเท่านั้น');
	}
	return resolve(event);
};

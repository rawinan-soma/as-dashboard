import { error, type Handle } from '@sveltejs/kit';
import { dev } from '$app/environment';
import { env } from '$env/dynamic/private';
import { appConfig, assertValidConfig } from '$lib/config';
import { mayAccess } from '$lib/server/admin-guard';

assertValidConfig(appConfig);

export const handle: Handle = async ({ event, resolve }) => {
	// No sign-in yet: every visitor is a viewer until the session guard exists (FR-03).
	// In development only, DEV_ROLE=admin opens the admin pages.
	event.locals.role = dev && env.DEV_ROLE === 'admin' ? 'admin' : 'viewer';
	event.locals.email = dev ? (env.DEV_EMAIL ?? 'admin@dev.local') : '';
	if (!mayAccess(event.route.id, event.locals.role)) {
		error(403, 'หน้านี้สำหรับผู้ดูแลเท่านั้น');
	}
	return resolve(event);
};

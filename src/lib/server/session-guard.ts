import { error } from '@sveltejs/kit';
import { isRead, type GuardedRequest } from './admin-guard';
import type { SessionUser } from './session';

/** The only routes a visitor without a session reaches: sign-in and the set-password page (FR-03). */
const PUBLIC_ROUTES = new Set(['/(auth)/login', '/(auth)/setup/[token]']);

/**
 * What `handle` does with a request that has no valid session. A public route is served. A page,
 * or a client navigation's `__data.json`, goes to sign-in with no data: SvelteKit answers a data
 * request's redirect as JSON the client follows (FR-03, OQ-48). A form action or an endpoint is
 * refused, so nothing runs and no file is sent.
 */
export function withoutSession(request: GuardedRequest): 'serve' | 'sign-in' | 'refuse' {
	if (request.routeId !== null && PUBLIC_ROUTES.has(request.routeId)) return 'serve';
	return isRead(request.method) && !request.isEndpoint ? 'sign-in' : 'refuse';
}

/** The answer to a form action or an endpoint without a session. */
export function refuseWithoutSession(): never {
	error(401, 'เข้าระบบก่อนใช้หน้านี้');
}

/** The signed-in user. `handle` lets no request past without one, except to the public routes. */
export function signedIn(locals: App.Locals): SessionUser {
	return locals.user ?? refuseWithoutSession();
}

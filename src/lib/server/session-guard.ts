import { error } from '@sveltejs/kit';
import type { SessionUser } from './session';

/** The only routes a visitor without a session reaches: sign-in and the set-password page (FR-03). */
const PUBLIC_ROUTES = new Set(['/(auth)/login', '/(auth)/setup/[token]']);

export const isPublicRoute = (routeId: string | null) =>
	routeId !== null && PUBLIC_ROUTES.has(routeId);

export interface UnsignedRequest {
	routeId: string | null;
	method: string;
	/** The matched route has a `+server.ts`, such as the import download. */
	isEndpoint: boolean;
}

/**
 * What `handle` does with a request that has no valid session. A public route is served. A page,
 * or a client navigation's `__data.json`, goes to sign-in with no data: SvelteKit answers a data
 * request's redirect as JSON the client follows (FR-03, OQ-48). A form action or an endpoint is
 * refused, so nothing runs and no file is sent.
 */
export function withoutSession(request: UnsignedRequest): 'serve' | 'sign-in' | 'refuse' {
	if (isPublicRoute(request.routeId)) return 'serve';
	if (request.isEndpoint) return 'refuse';
	return request.method === 'GET' || request.method === 'HEAD' ? 'sign-in' : 'refuse';
}

/** The signed-in user. `handle` lets no request past without one, except to the public routes. */
export function signedIn(locals: App.Locals): SessionUser {
	if (!locals.user) error(401, 'เข้าระบบก่อนใช้หน้านี้');
	return locals.user;
}

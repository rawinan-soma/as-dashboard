import type { UserRole } from '$lib/domain/model';

/**
 * Decides on SvelteKit's matched route id, not the raw URL: the router decodes the path before
 * matching, so `/%61dmin/import` reaches an admin route while its raw pathname does not start
 * with `/admin`. Route groups such as `(app)` add no URL segment and are skipped.
 */
export function isAdminRoute(routeId: string | null): boolean {
	if (routeId === null) return false;
	const firstSegment = routeId
		.split('/')
		.find((segment) => segment !== '' && !(segment.startsWith('(') && segment.endsWith(')')));
	return firstSegment === 'admin';
}

/** A request with no matched route (a 404) needs no guard. */
export function mayAccess(routeId: string | null, role: UserRole): boolean {
	return role === 'admin' || !isAdminRoute(routeId);
}

export type GuardedRequest = {
	routeId: string | null;
	role: UserRole;
	method: string;
	/** The matched route has a `+server.ts`, so no page or layout load runs for it. */
	isEndpoint: boolean;
	/**
	 * A client navigation's `__data.json`. It must be refused here: SvelteKit runs the page's server
	 * load alongside the layout's, so the layout's 403 would not stop the page data being sent.
	 */
	isDataRequest: boolean;
};

/**
 * The first gate, in `handle`. It refuses a viewer every admin form action and endpoint. A viewer
 * whose browser loads an admin page as a document passes it, so that `admin/+layout.server.ts` can refuse with the error
 * page under the app header (SC-08): an error thrown in `handle` skips every `+error.svelte`.
 */
export function passesHook(request: GuardedRequest): boolean {
	const { routeId, role, method, isEndpoint, isDataRequest } = request;
	if (mayAccess(routeId, role)) return true;
	return (method === 'GET' || method === 'HEAD') && !isEndpoint && !isDataRequest;
}

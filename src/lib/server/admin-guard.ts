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

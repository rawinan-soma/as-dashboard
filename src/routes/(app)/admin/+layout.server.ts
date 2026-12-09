import { error } from '@sveltejs/kit';
import { mayAccess } from '$lib/server/admin-guard';
import { signedIn } from '$lib/server/session-guard';
import type { LayoutServerLoad } from './$types';

// Refuses a viewer here rather than in `handle`, so SC-08 renders under the app header.
// The hook still refuses form actions and endpoints, which this load does not run for.
export const load: LayoutServerLoad = ({ locals, route }) => {
	if (!mayAccess(route.id, signedIn(locals).role)) error(403, 'หน้านี้สำหรับผู้ดูแลเท่านั้น');
};

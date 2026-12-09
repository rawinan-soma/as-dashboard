import { signedIn } from '$lib/server/session-guard';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals }) => ({ role: signedIn(locals).role });

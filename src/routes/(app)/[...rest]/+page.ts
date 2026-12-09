import { error } from '@sveltejs/kit';

// Catches every path no other route matches, so a mistyped link gets the 404 under the app header.
export const load = () => error(404, 'ไม่พบหน้านี้');

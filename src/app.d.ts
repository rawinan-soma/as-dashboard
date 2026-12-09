import type { SessionUser } from '$lib/server/session';

declare global {
	namespace App {
		interface Locals {
			/**
			 * The signed-in user, read fresh on every request by the Session guard in `handle` (FR-03).
			 * Null only on the public routes, sign-in and the set-password page.
			 */
			user: SessionUser | null;
		}
	}
}

export {};

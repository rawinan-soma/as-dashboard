import type { UserRole } from '$lib/domain/model';

declare global {
	namespace App {
		interface Locals {
			role: UserRole;
			/** Who is acting; stored on each import. A fixed dev address until sign-in exists. */
			email: string;
		}
	}
}

export {};

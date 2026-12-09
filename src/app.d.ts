import type { UserRole } from '$lib/domain/model';

declare global {
	namespace App {
		interface Locals {
			role: UserRole;
		}
	}
}

export {};

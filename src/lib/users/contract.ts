import type { UserRole } from '$lib/domain/model';

/** One authorized user as the Users page (SC-05) shows it. Never carries a hash or a token. */
export interface UserRow {
	id: number;
	email: string;
	/** Empty for an admin the server command created, until an admin fills it in (OQ-38). */
	realName: string;
	agency: string;
	role: UserRole;
	hasPassword: boolean;
	/** ISO instant the user's one link stops working, or null when the user has no link. */
	linkExpiresAt: string | null;
	/** The signed-in admin's own row: no remove, no role change (OQ-19). */
	isSelf: boolean;
}

/** A password setup link right after it was created: the only time its URL exists (TD-06). */
export interface IssuedLink {
	email: string;
	url: string;
	/** ISO instant. */
	expiresAt: string;
}

export const USER_ROLES = ['viewer', 'admin'] as const satisfies readonly UserRole[];

export const ROLE_LABEL: Record<UserRole, string> = { viewer: 'ผู้ดู', admin: 'ผู้ดูแล' };

export interface NewUser {
	email: string;
	realName: string;
	agency: string;
	role: UserRole;
}

export type NewUserField = Exclude<keyof NewUser, 'role'>;

/** Actions that act on one existing user. */
export type RowAction = 'link' | 'remove' | 'role' | 'edit';

/** The result of every form action on the Users page. */
export type UsersOutcome =
	| { action: 'add'; status: 'done'; link: IssuedLink }
	/** Echoes what the admin typed so the panel keeps it. */
	| {
			action: 'add';
			status: 'refused';
			values: NewUser;
			fieldErrors: Partial<Record<NewUserField, string>>;
	  }
	| { action: 'link'; status: 'done'; userId: number; link: IssuedLink }
	| { action: Exclude<RowAction, 'link'>; status: 'done'; userId: number }
	| { action: RowAction; status: 'refused'; userId: number; message: string };

export type RowRefusal = Extract<UsersOutcome, { status: 'refused'; userId: number }>;

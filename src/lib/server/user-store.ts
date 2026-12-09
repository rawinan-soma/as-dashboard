/**
 * Authorized users and their password setup links in PostgreSQL. Every change is one transaction
 * with its audit entry, so a failed audit insert leaves the users as they were (FR-24, OQ-26). A
 * link token is stored only as its SHA-256 hash (NFR-01, TD-06), so the token a function returns is
 * the one chance to show it.
 *
 * Locks: a change takes the row locks it needs before it reads what it decides on, always in
 * ascending user id, then the link rows of those users. One order everywhere means two changes
 * cannot deadlock.
 */
import { hash } from '@node-rs/argon2';
import { and, asc, eq, gt, lte, or } from 'drizzle-orm';
import type { UserRole } from '$lib/domain/model';
import type { NewUser, NewUserField, UserRow } from '$lib/users/contract';
import { appendAudit, type Context } from './audit-log';
import { db, type Transaction } from './db/client';
import { authorizedUsers, passwordSetupLinks, sessions } from './db/schema';
import { hashToken, newSetupLink } from './setup-link';

export type { Context };

export interface IssuedToken {
	email: string;
	token: string;
	expiresAt: Date;
}

export type Refusal = { ok: false; message: string };
type Result<T = object> = ({ ok: true } & T) | Refusal;

const sameEmail = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** Admins first, then by email (SC-05). */
export async function userRows(actor: string): Promise<UserRow[]> {
	const rows = await db()
		.select({
			id: authorizedUsers.id,
			email: authorizedUsers.email,
			realName: authorizedUsers.realName,
			agency: authorizedUsers.agency,
			role: authorizedUsers.role,
			passwordHash: authorizedUsers.passwordHash,
			linkExpiresAt: passwordSetupLinks.expiresAt
		})
		.from(authorizedUsers)
		.leftJoin(passwordSetupLinks, eq(passwordSetupLinks.userId, authorizedUsers.id));
	return rows
		.map(({ passwordHash, linkExpiresAt, ...user }) => ({
			...user,
			realName: user.realName ?? '',
			agency: user.agency ?? '',
			hasPassword: passwordHash !== null,
			linkExpiresAt: linkExpiresAt?.toISOString() ?? null,
			isSelf: sameEmail(user.email, actor)
		}))
		.sort(
			(a, b) =>
				Number(b.role === 'admin') - Number(a.role === 'admin') || a.email.localeCompare(b.email)
		);
}

/** A link that was neither used nor replaced (its row exists) and has not expired at `now`. */
const usableLink = (tokenHash: string, now: Date) =>
	and(eq(passwordSetupLinks.tokenHash, tokenHash), gt(passwordSetupLinks.expiresAt, now));

/** The user a usable link belongs to, or null for a link that was replaced, used or expired. */
export async function linkHolder(token: string, now: Date): Promise<string | null> {
	const [row] = await db()
		.select({ email: authorizedUsers.email })
		.from(passwordSetupLinks)
		.innerJoin(authorizedUsers, eq(authorizedUsers.id, passwordSetupLinks.userId))
		.where(usableLink(hashToken(token), now));
	return row?.email ?? null;
}

/**
 * FR-02: uses up a usable link, stores the password's argon2 hash and ends every session of the
 * user, in one transaction. Returns the email, or null and changes nothing. Deleting the link row
 * is the check: when it finds no row, the link was used, replaced or expired meanwhile.
 */
export async function useLink(token: string, password: string, now: Date): Promise<string | null> {
	const tokenHash = hashToken(token);
	const passwordHash = await hash(password);
	return db().transaction(async (tx) => {
		const [link] = await tx
			.select({ userId: passwordSetupLinks.userId })
			.from(passwordSetupLinks)
			.where(eq(passwordSetupLinks.tokenHash, tokenHash));
		if (!link) return null;
		const [user] = await tx
			.select({ email: authorizedUsers.email })
			.from(authorizedUsers)
			.where(eq(authorizedUsers.id, link.userId))
			.for('update');
		if (!user) return null;
		const used = await tx
			.delete(passwordSetupLinks)
			.where(usableLink(tokenHash, now))
			.returning({ userId: passwordSetupLinks.userId });
		if (used.length === 0) return null;
		await tx
			.update(authorizedUsers)
			.set({ passwordHash })
			.where(eq(authorizedUsers.id, link.userId));
		await tx.delete(sessions).where(eq(sessions.userId, link.userId));
		return user.email;
	});
}

const NOT_FOUND: Refusal = { ok: false, message: 'ไม่พบผู้ใช้นี้แล้ว อาจมีผู้ดูแลคนอื่นลบไปก่อน' };

type Locked = { id: number; email: string; role: UserRole };

const lockedColumns = {
	id: authorizedUsers.id,
	email: authorizedUsers.email,
	role: authorizedUsers.role
};

async function lockUser(tx: Transaction, userId: number): Promise<Locked | undefined> {
	const [user] = await tx
		.select(lockedColumns)
		.from(authorizedUsers)
		.where(eq(authorizedUsers.id, userId))
		.for('update');
	return user;
}

/**
 * Locks the user and every admin row (`SELECT … FOR UPDATE`), so two admins cannot remove or demote
 * the last two admins at once (FR-07, FR-08). A concurrent change of the same rows waits for this
 * transaction, then reads what it committed.
 *
 * The query runs twice. The first one can wait for a promotion to commit, and its snapshot is older
 * than that commit, so it misses the new admin. The second one starts after every change it waited
 * for, and any later change to the admins needs a row this transaction now holds.
 */
async function lockUserAndAdmins(
	tx: Transaction,
	userId: number
): Promise<{ user: Locked | undefined; admins: number }> {
	const lock = () =>
		tx
			.select(lockedColumns)
			.from(authorizedUsers)
			.where(or(eq(authorizedUsers.role, 'admin'), eq(authorizedUsers.id, userId)))
			.orderBy(asc(authorizedUsers.id))
			.for('update');
	await lock();
	const rows = await lock();
	return {
		user: rows.find((row) => row.id === userId),
		admins: rows.filter((row) => row.role === 'admin').length
	};
}

/** Replaces the user's link and deletes every expired link of anyone (FR-06, OQ-42). */
async function replaceLink(tx: Transaction, userId: number, now: Date) {
	const { token, tokenHash, expiresAt } = newSetupLink(now);
	await tx
		.delete(passwordSetupLinks)
		.where(or(eq(passwordSetupLinks.userId, userId), lte(passwordSetupLinks.expiresAt, now)));
	await tx.insert(passwordSetupLinks).values({ tokenHash, userId, expiresAt });
	return { token, expiresAt };
}

/** FR-05: the new user starts with no password and one link. */
export async function addUser(
	context: Context,
	input: NewUser
): Promise<
	| { ok: true; issued: IssuedToken }
	| { ok: false; fieldErrors: Partial<Record<NewUserField, string>> }
> {
	const values = {
		email: input.email.trim().toLowerCase(),
		realName: input.realName.trim(),
		agency: input.agency.trim()
	};
	const taken = { ok: false, fieldErrors: { email: 'อีเมลนี้เป็นผู้ใช้อยู่แล้ว' } } as const;
	return db().transaction(async (tx) => {
		const fieldErrors: Partial<Record<NewUserField, string>> = {};
		if (values.email === '') fieldErrors.email = 'กรอกอีเมล';
		else if (!values.email.includes('@')) fieldErrors.email = 'อีเมลต้องมี @';
		else {
			const [existing] = await tx
				.select({ id: authorizedUsers.id })
				.from(authorizedUsers)
				.where(eq(authorizedUsers.email, values.email));
			if (existing) fieldErrors.email = taken.fieldErrors.email;
		}
		if (values.realName === '') fieldErrors.realName = 'กรอกชื่อ-นามสกุล';
		if (values.agency === '') fieldErrors.agency = 'กรอกหน่วยงาน';
		if (Object.keys(fieldErrors).length > 0) return { ok: false, fieldErrors };

		// A concurrent add of the same email commits first: the unique index refuses this one.
		const [user] = await tx
			.insert(authorizedUsers)
			.values({ ...values, role: input.role })
			.onConflictDoNothing({ target: authorizedUsers.email })
			.returning({ id: authorizedUsers.id });
		if (!user) return taken;
		const { token, expiresAt } = await replaceLink(tx, user.id, context.now);
		await appendAudit(tx, context, {
			action: 'add_user',
			targetEmail: values.email,
			role: input.role
		});
		return { ok: true, issued: { email: values.email, token, expiresAt } };
	});
}

/** FR-06: the new link replaces any earlier one; a set password keeps working until it is used. */
export async function issueLink(
	context: Context,
	userId: number
): Promise<Result<{ issued: IssuedToken }>> {
	return db().transaction(async (tx) => {
		const user = await lockUser(tx, userId);
		if (!user) return NOT_FOUND;
		const { token, expiresAt } = await replaceLink(tx, userId, context.now);
		await appendAudit(tx, context, { action: 'issue_link', targetEmail: user.email });
		return { ok: true, issued: { email: user.email, token, expiresAt } };
	});
}

/** FR-07: the user goes with their sessions and link (the foreign keys cascade). */
export async function removeUser(context: Context, userId: number): Promise<Result> {
	return db().transaction(async (tx) => {
		const { user, admins } = await lockUserAndAdmins(tx, userId);
		if (!user) return NOT_FOUND;
		if (sameEmail(user.email, context.actor)) {
			return { ok: false, message: 'ลบบัญชีของตัวเองไม่ได้ ผู้ดูแลคนอื่นต้องลบให้' };
		}
		if (user.role === 'admin' && admins === 1) {
			return { ok: false, message: 'ลบไม่ได้ ระบบต้องมีผู้ดูแลอย่างน้อยหนึ่งคน' };
		}
		await tx.delete(authorizedUsers).where(eq(authorizedUsers.id, userId));
		await appendAudit(tx, context, { action: 'remove_user', targetEmail: user.email });
		return { ok: true };
	});
}

/** FR-08. Choosing the role the user already has changes nothing, writes no audit entry, and succeeds. */
export async function changeRole(
	context: Context,
	userId: number,
	role: UserRole
): Promise<Result> {
	return db().transaction(async (tx) => {
		const { user, admins } = await lockUserAndAdmins(tx, userId);
		if (!user) return NOT_FOUND;
		if (sameEmail(user.email, context.actor)) {
			return { ok: false, message: 'เปลี่ยนบทบาทของตัวเองไม่ได้ ผู้ดูแลคนอื่นต้องเปลี่ยนให้' };
		}
		if (role === 'viewer' && user.role === 'admin' && admins === 1) {
			return { ok: false, message: 'เปลี่ยนเป็นผู้ดูไม่ได้ ระบบต้องมีผู้ดูแลอย่างน้อยหนึ่งคน' };
		}
		if (user.role === role) return { ok: true };
		await tx.update(authorizedUsers).set({ role }).where(eq(authorizedUsers.id, userId));
		await appendAudit(tx, context, { action: 'change_role', targetEmail: user.email, role });
		return { ok: true };
	});
}

/** FR-26: any user, the admin's own row included. Changes only the two columns, audits nothing. */
export async function editUser(
	_: Context,
	userId: number,
	input: { realName: string; agency: string }
): Promise<Result> {
	const realName = input.realName.trim();
	const agency = input.agency.trim();
	return db().transaction(async (tx) => {
		if (!(await lockUser(tx, userId))) return NOT_FOUND;
		if (realName === '' || agency === '') {
			return { ok: false, message: 'กรอกทั้งชื่อ-นามสกุลและหน่วยงาน' };
		}
		await tx
			.update(authorizedUsers)
			.set({ realName, agency })
			.where(eq(authorizedUsers.id, userId));
		return { ok: true };
	});
}

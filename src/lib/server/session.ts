/**
 * Sign-in and the sessions it creates (FR-01, FR-03, TD-07). The cookie holds a random token;
 * the `sessions` table holds only its SHA-256 hash (NFR-01), so a stored row cannot be replayed as
 * a cookie. Every rule compares against the `now` the caller passes, never the database's clock.
 */
import { randomBytes } from 'node:crypto';
import { hash, verify } from '@node-rs/argon2';
import { and, eq, gt, not, sql } from 'drizzle-orm';
import type { UserRole } from '$lib/domain/model';
import { db } from './db/client';
import { authorizedUsers, sessions } from './db/schema';
import { normalEmail } from './email';
import { hashToken } from './setup-link';

export const SESSION_COOKIE = 'session';
/** A session ends after 8 hours without a request (FR-03). */
export const IDLE_LIMIT_MS = 8 * 60 * 60 * 1000;
/** A session ends 7 days after sign-in, however busy (FR-03). The cookie lives as long. */
export const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export interface SessionUser {
	id: number;
	email: string;
	role: UserRole;
}

const before = (now: Date, ms: number) => new Date(now.getTime() - ms);

/** A session still in force at `now`: less than 8 hours idle and less than 7 days old (FR-03). */
const live = (now: Date) =>
	sql`(${gt(sessions.lastSeenAt, before(now, IDLE_LIMIT_MS))} AND ${gt(sessions.createdAt, before(now, MAX_AGE_MS))})`;

/**
 * Compared against when the email is unknown or has no password yet, so those refusals take as
 * long as a wrong password and the timing does not tell which emails have accounts (OQ-22).
 */
let decoy: Promise<string> | undefined;

/**
 * FR-01: a new session token for the right email (in any letter case) and password, or null. A
 * wrong password, an unknown email and a user with no password yet all get null.
 *
 * argon2 runs before any lock. The session is then inserted while the user's row is held
 * `FOR SHARE`, and only if the hash is still the one verified: a password set through a link
 * meanwhile (which ends every session, FR-02) or a removal (FR-07) wins, and this sign-in fails as
 * it would after them.
 */
export async function signIn(
	email: string,
	password: string,
	now: Date
): Promise<{ token: string; user: SessionUser } | null> {
	const [user] = await db()
		.select({ id: authorizedUsers.id, passwordHash: authorizedUsers.passwordHash })
		.from(authorizedUsers)
		.where(eq(authorizedUsers.email, normalEmail(email)));
	if (!user?.passwordHash) {
		decoy ??= hash(randomBytes(24).toString('base64url'));
		await verify(await decoy, password);
		return null;
	}
	if (!(await verify(user.passwordHash, password))) return null;

	await db()
		.delete(sessions)
		.where(not(live(now)));
	const token = randomBytes(32).toString('base64url');
	const created = await db().transaction(async (tx) => {
		const [locked] = await tx
			.select({
				id: authorizedUsers.id,
				email: authorizedUsers.email,
				role: authorizedUsers.role,
				passwordHash: authorizedUsers.passwordHash
			})
			.from(authorizedUsers)
			.where(eq(authorizedUsers.id, user.id))
			.for('share');
		if (locked?.passwordHash !== user.passwordHash) return null;
		await tx
			.insert(sessions)
			.values({ tokenHash: hashToken(token), userId: user.id, createdAt: now, lastSeenAt: now });
		return { id: locked.id, email: locked.email, role: locked.role };
	});
	return created ? { token, user: created } : null;
}

/**
 * FR-03: the session's user, read fresh with their current role, or null. A valid session's
 * `last_seen_at` moves to `now`. An expired one is deleted. A removed user's sessions went with
 * them (the foreign key cascades).
 */
export async function validateSession(token: string, now: Date): Promise<SessionUser | null> {
	const tokenHash = hashToken(token);
	const [user] = await db()
		.update(sessions)
		.set({ lastSeenAt: now })
		.from(authorizedUsers)
		.where(
			and(eq(sessions.tokenHash, tokenHash), eq(authorizedUsers.id, sessions.userId), live(now))
		)
		.returning({
			id: authorizedUsers.id,
			email: authorizedUsers.email,
			role: authorizedUsers.role
		});
	if (user) return user;
	await db().delete(sessions).where(eq(sessions.tokenHash, tokenHash));
	return null;
}

/**
 * What the first-admin server command does to the database (FR-09, TD-09). It creates the first
 * admin from an email alone, or replaces an existing admin's link, and refuses anyone else. It
 * writes no audit entry (OQ-07). Node runs it through the command without SvelteKit's aliases, so
 * this file uses no `$lib` path.
 *
 * Locks: the `firstAdmin` advisory lock first, so two commands run one after another and cannot
 * both find no admin. Then the admins' rows and the email's row, in ascending id, as the user store
 * takes them, so an admin action on the same rows waits for this command or this command for it.
 */
import { asc, eq, or } from 'drizzle-orm';
import type { Database } from './db/client.ts';
import { lockForTransaction } from './db/locks.ts';
import { authorizedUsers } from './db/schema.ts';
import { replaceLink } from './setup-link.ts';

export type FirstAdminOutcome =
	| { kind: 'created' | 'reissued'; email: string; token: string; expiresAt: Date }
	| { kind: 'refused'; reason: 'not-an-email' | 'not-an-admin' | 'admin-exists'; email: string };

export async function createFirstAdmin(
	ex: Database,
	rawEmail: string,
	now: Date
): Promise<FirstAdminOutcome> {
	const email = rawEmail.trim().toLowerCase();
	if (!/^[^\s@]+@[^\s@]+$/.test(email)) return { kind: 'refused', reason: 'not-an-email', email };
	return ex.transaction(async (tx) => {
		await lockForTransaction(tx, 'firstAdmin');
		const rows = await tx
			.select({ id: authorizedUsers.id, email: authorizedUsers.email, role: authorizedUsers.role })
			.from(authorizedUsers)
			.where(or(eq(authorizedUsers.role, 'admin'), eq(authorizedUsers.email, email)))
			.orderBy(asc(authorizedUsers.id))
			.for('update');
		const user = rows.find((row) => row.email === email);
		if (user && user.role !== 'admin') return { kind: 'refused', reason: 'not-an-admin', email };
		if (user) {
			const { token, expiresAt } = await replaceLink(tx, user.id, now);
			return { kind: 'reissued', email, token, expiresAt };
		}
		if (rows.length > 0) return { kind: 'refused', reason: 'admin-exists', email };
		const [created] = await tx
			.insert(authorizedUsers)
			.values({ email, role: 'admin' })
			.returning({ id: authorizedUsers.id });
		const { token, expiresAt } = await replaceLink(tx, created.id, now);
		return { kind: 'created', email, token, expiresAt };
	});
}

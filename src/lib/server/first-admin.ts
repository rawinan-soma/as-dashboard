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
import { hasAt, normalEmail } from './email.ts';
import { replaceLink } from './setup-link.ts';

/**
 * The command's answer. A refusal names its reason instead of carrying the user store's Thai
 * message: the command words it for the operator, in English, on stderr.
 */
export type FirstAdminOutcome =
	| { kind: 'created' | 'reissued'; email: string; token: string; expiresAt: Date }
	| { kind: 'refused'; reason: 'not-an-email' | 'viewer' | 'admin-exists'; email: string };

export async function createFirstAdmin(
	ex: Database,
	rawEmail: string,
	now: Date
): Promise<FirstAdminOutcome> {
	const email = normalEmail(rawEmail);
	if (!hasAt(email)) return { kind: 'refused', reason: 'not-an-email', email };
	return ex.transaction(async (tx) => {
		await lockForTransaction(tx, 'firstAdmin');
		// One read is enough, unlike `lockUserAndAdmins` in the user store. A promotion it misses cannot
		// change the answer: promoting needs an admin, who is in `rows` already. The email's own row is
		// read again when its lock is granted, so a demotion or removal that commits first shows.
		const rows = await tx
			.select({ id: authorizedUsers.id, email: authorizedUsers.email, role: authorizedUsers.role })
			.from(authorizedUsers)
			.where(or(eq(authorizedUsers.role, 'admin'), eq(authorizedUsers.email, email)))
			.orderBy(asc(authorizedUsers.id))
			.for('update');
		const user = rows.find((row) => row.email === email);
		if (user?.role === 'viewer') return { kind: 'refused', reason: 'viewer', email };
		if (user) return { kind: 'reissued', email, ...(await replaceLink(tx, user.id, now)) };
		if (rows.length > 0) return { kind: 'refused', reason: 'admin-exists', email };
		const [created] = await tx
			.insert(authorizedUsers)
			.values({ email, role: 'admin' })
			.returning({ id: authorizedUsers.id });
		return { kind: 'created', email, ...(await replaceLink(tx, created.id, now)) };
	});
}

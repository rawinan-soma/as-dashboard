/**
 * A password setup link's token. Only its SHA-256 hash is stored (NFR-01, TD-06), so the token
 * `newSetupLink` returns is the one chance to show it. Imported by the seed and first-admin
 * commands, which Node runs without SvelteKit's aliases, so this file uses no `$lib` path.
 */
import { createHash, randomBytes } from 'node:crypto';
import { eq, lte, or } from 'drizzle-orm';
import type { Transaction } from './db/client.ts';
import { passwordSetupLinks } from './db/schema.ts';

export const LINK_LIFETIME_MS = 72 * 60 * 60 * 1000;

/**
 * `ORIGIN`, the app's public URL, as a bare origin, or a throw naming what is wrong. The first-admin
 * command calls it before it touches the database (FR-09).
 */
export function requireOrigin(env: Record<string, string | undefined> = process.env): string {
	const origin = env.ORIGIN;
	const example = 'such as https://as.example.org';
	if (!origin) throw new Error(`ORIGIN is not set; set it to the app’s public URL, ${example}`);
	const url = URL.parse(origin);
	if (!url || !['http:', 'https:'].includes(url.protocol)) {
		throw new Error(`ORIGIN must be the app’s public http(s) URL, ${example}`);
	}
	return url.origin;
}

/** The page a setup link opens, on the app at `origin`. */
export const setupLinkUrl = (origin: string, token: string) => `${origin}/setup/${token}`;

export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

/** A new token and what is stored for it: its hash and the moment 72 hours from `now` (FR-06). */
export function newSetupLink(now: Date): { token: string; tokenHash: string; expiresAt: Date } {
	const token = randomBytes(32).toString('base64url');
	return {
		token,
		tokenHash: hashToken(token),
		expiresAt: new Date(now.getTime() + LINK_LIFETIME_MS)
	};
}

/** Replaces the user's link and deletes every expired link of anyone (FR-06, OQ-42). */
export async function replaceLink(tx: Transaction, userId: number, now: Date) {
	const { token, tokenHash, expiresAt } = newSetupLink(now);
	await tx
		.delete(passwordSetupLinks)
		.where(or(eq(passwordSetupLinks.userId, userId), lte(passwordSetupLinks.expiresAt, now)));
	await tx.insert(passwordSetupLinks).values({ tokenHash, userId, expiresAt });
	return { token, expiresAt };
}

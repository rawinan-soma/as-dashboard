/**
 * A password setup link's token. Only its SHA-256 hash is stored (NFR-01, TD-06), so the token
 * `newSetupLink` returns is the one chance to show it. Imported by the seed command, which Node runs
 * without SvelteKit's aliases, so this file uses no `$lib` path.
 */
import { createHash, randomBytes } from 'node:crypto';

export const LINK_LIFETIME_MS = 72 * 60 * 60 * 1000;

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

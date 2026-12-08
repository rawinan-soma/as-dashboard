// Shared by the app and the server-side CLI.
import { sql } from './db.js';
import { newToken, hashToken } from './tokens.js';
export const LINK_TTL_MS = 72 * 3600_000;

/** Issue a password setup link; any earlier link of this user dies (unique user_id). */
export async function issueSetupLink(userId, nowMs = Date.now()) {
  const token = newToken();
  await sql.begin(async (tx) => {
    await tx`delete from setup_links where user_id = ${userId}`;
    await tx`insert into setup_links ${tx({ token_hash: hashToken(token), user_id: userId, expires_at: nowMs + LINK_TTL_MS })}`;
  });
  return token;
}

import { hash, verify } from '@node-rs/argon2';
import { sql } from './db.js';
import { now } from './clock.js';
import { newToken, hashToken } from './tokens.js';

export const IDLE_MS = 8 * 3600_000;
export const MAX_AGE_MS = 7 * 24 * 3600_000;
const WINDOW_MS = 15 * 60_000;
const ACCOUNT_FAILS = 5;
const IP_ATTEMPTS = 20;
const COMMON = new Set(['password1234', '123456789012', 'qwertyuiopas', '111111111111', 'iloveyou1234']);

// ---------- sessions ----------
export async function createSession(userId) {
  const token = newToken();
  const t = now();
  await sql`insert into sessions ${sql({ id_hash: hashToken(token), user_id: userId, created_at: t, last_seen_at: t })}`;
  return token;
}

/** Checked on every request: a deleted user has no row, so the join returns nothing. */
export async function validateSession(token) {
  if (!token) return null;
  const id = hashToken(token);
  const [row] = await sql`select s.created_at, s.last_seen_at, u.id, u.email, u.role
    from sessions s join users u on u.id = s.user_id where s.id_hash = ${id}`;
  if (!row) return null;
  const t = now();
  if (t - Number(row.last_seen_at) > IDLE_MS || t - Number(row.created_at) > MAX_AGE_MS) {
    await sql`delete from sessions where id_hash = ${id}`;
    return null;
  }
  await sql`update sessions set last_seen_at = ${t} where id_hash = ${id}`;
  return { id: row.id, email: row.email, role: row.role };
}

export const deleteSession = (token) => sql`delete from sessions where id_hash = ${hashToken(token)}`;

// ---------- rate limits (in memory, lost on restart: accepted) ----------
const accountFails = new Map(); // email -> [ms]
const ipAttempts = new Map(); // ip -> [ms]
const recent = (m, k) => (m.get(k) ?? []).filter((x) => now() - x < WINDOW_MS);
export const resetLimits = () => { accountFails.clear(); ipAttempts.clear(); };
export const limitState = () => ({
  accountFails: Object.fromEntries([...accountFails].map(([k]) => [k, recent(accountFails, k).length])),
  ipAttempts: Object.fromEntries([...ipAttempts].map(([k]) => [k, recent(ipAttempts, k).length]))
});

/** @returns {{ok:true,userId:number}|{ok:false,reason:'ip_limited'|'account_locked'|'bad_credentials'}} */
export async function attemptLogin(email, password, ip) {
  email = String(email).trim().toLowerCase();
  const ipList = recent(ipAttempts, ip);
  if (ipList.length >= IP_ATTEMPTS) return { ok: false, reason: 'ip_limited' };
  ipAttempts.set(ip, [...ipList, now()]);

  const fails = recent(accountFails, email);
  if (fails.length >= ACCOUNT_FAILS) return { ok: false, reason: 'account_locked' };

  const [u] = await sql`select id, password_hash from users where email = ${email}`;
  const good = u?.password_hash ? await verify(u.password_hash, password) : false;
  if (!good) {
    accountFails.set(email, [...fails, now()]);
    return { ok: false, reason: 'bad_credentials' };
  }
  accountFails.delete(email);
  return { ok: true, userId: u.id };
}

// ---------- setup links ----------
export async function findSetupLink(token) {
  const [row] = await sql`select l.user_id, l.expires_at, u.email from setup_links l join users u on u.id = l.user_id
    where l.token_hash = ${hashToken(token)}`;
  if (!row || Number(row.expires_at) <= now()) return null;
  return row;
}

export function passwordProblem(pw) {
  if (pw.length < 12) return 'รหัสผ่านต้องยาวอย่างน้อย 12 ตัว';
  if (COMMON.has(pw.toLowerCase())) return 'รหัสผ่านนี้ถูกใช้บ่อยเกินไป';
  return null;
}

/** Consume the link, set the password, end every existing session. */
export async function useSetupLink(token, password) {
  const link = await findSetupLink(token);
  if (!link) return false;
  const h = await hash(password);
  return sql.begin(async (tx) => {
    const del = await tx`delete from setup_links where token_hash = ${hashToken(token)} returning user_id`;
    if (del.count !== 1) return false; // lost a race: single use holds
    await tx`update users set password_hash = ${h} where id = ${link.user_id}`;
    await tx`delete from sessions where user_id = ${link.user_id}`;
    return true;
  });
}

// PROTOTYPE ONLY: test hooks. Never ship.
import { json, error } from '@sveltejs/kit';
import { sql } from '$lib/server/db.js';
import { advance, resetClock, now } from '$lib/server/clock.js';
import { resetLimits, limitState } from '$lib/server/auth.js';

export async function GET({ params, locals, request, getClientAddress, url }) {
  if (!process.env.PROTOTYPE_DEBUG) error(404);
  if (params.action === 'me') return json({ user: locals.user });
  if (params.action === 'request')
    return json({ clientAddress: getClientAddress(), origin: url.origin,
      headers: Object.fromEntries([...request.headers].filter(([k]) => /^(cf-|x-forwarded|host)/.test(k))) });
  if (params.action === 'limits') return json(limitState());
  error(404);
}
export async function POST({ params, request }) {
  if (!process.env.PROTOTYPE_DEBUG) error(404);
  if (params.action === 'reset') {
    await sql`truncate users, sessions, setup_links restart identity cascade`;
    resetLimits(); resetClock();
    return json({ ok: true });
  }
  if (params.action === 'advance') { advance(Number((await request.json()).ms)); return json({ now: now() }); }
  error(404);
}

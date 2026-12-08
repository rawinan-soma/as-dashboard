import { ensureSchema } from '$lib/server/db.js';
import { validateSession } from '$lib/server/auth.js';
import { redirect } from '@sveltejs/kit';

await ensureSchema();
const PUBLIC = [/^\/login$/, /^\/setup\//, /^\/debug\//];

export async function handle({ event, resolve }) {
  event.locals.user = await validateSession(event.cookies.get('session'));
  if (!event.locals.user && !PUBLIC.some((r) => r.test(event.url.pathname))) {
    if (event.cookies.get('session')) event.cookies.delete('session', { path: '/' });
    redirect(303, '/login');
  }
  return resolve(event);
}

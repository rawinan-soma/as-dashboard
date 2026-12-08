import { fail, redirect } from '@sveltejs/kit';
import { attemptLogin, createSession, MAX_AGE_MS } from '$lib/server/auth.js';

export const actions = {
  default: async ({ request, cookies, getClientAddress }) => {
    const f = await request.formData();
    const r = await attemptLogin(f.get('email') ?? '', String(f.get('password') ?? ''), getClientAddress());
    if (!r.ok) return fail(r.reason === 'bad_credentials' ? 400 : 429, { reason: r.reason });
    const token = await createSession(r.userId);
    cookies.set('session', token, { path: '/', httpOnly: true, sameSite: 'lax', maxAge: MAX_AGE_MS / 1000 });
    redirect(303, '/');
  }
};

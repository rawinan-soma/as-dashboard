import { fail, redirect } from '@sveltejs/kit';
import { dev } from '$app/environment';
import { env } from '$env/dynamic/private';
import { PASSWORD_SET_COOKIE } from '$lib/auth/flash';
import type { SignInRefusal } from '$lib/auth/contract';
import { accessContact } from '$lib/server/access-contact';
import { formText as text } from '$lib/server/form';
import { MAX_AGE_MS, SESSION_COOKIE, signIn } from '$lib/server/session';
import { signInThrottle } from '$lib/server/sign-in-throttle';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ cookies }) => {
	const passwordSet = cookies.get(PASSWORD_SET_COOKIE) ?? null;
	if (passwordSet) cookies.delete(PASSWORD_SET_COOKIE, { path: '/login' });
	return { contact: accessContact(env), passwordSet };
};

export const actions = {
	/**
	 * FR-01. A sign-in goes to the container log only, never the audit log (FR-24). A refusal is not
	 * logged: what was typed may be someone else's email, a password, or a forged log line. Nor is
	 * a throttled one (FR-04).
	 *
	 * The client IP is SvelteKit's client address, which adapter-node reads from `CF-Connecting-IP`
	 * when `ADDRESS_HEADER=cf-connecting-ip` (C3).
	 */
	default: async ({ request, cookies, getClientAddress }) => {
		const form = await request.formData();
		const email = text(form, 'email').trim();
		const now = new Date();
		const answer = await signInThrottle.attempt(email, getClientAddress(), now, () =>
			signIn(email, text(form, 'password'), now)
		);
		if (answer.kind === 'refused') {
			return fail(400, { reason: 'credentials', email } satisfies SignInRefusal);
		}
		if (answer.kind === 'throttled') {
			const refusal = { reason: 'throttled', email, waitMinutes: answer.waitMinutes } as const;
			return fail(429, refusal satisfies SignInRefusal);
		}
		const session = answer.value;
		console.info(`sign-in: ${session.user.email}`);
		cookies.set(SESSION_COOKIE, session.token, {
			path: '/',
			httpOnly: true,
			sameSite: 'lax',
			secure: !dev,
			maxAge: MAX_AGE_MS / 1000
		});
		// Always the map, not the page the user was on before (OQ-48).
		redirect(303, '/');
	}
} satisfies Actions;

import { fail, redirect } from '@sveltejs/kit';
import { dev } from '$app/environment';
import { env } from '$env/dynamic/private';
import { PASSWORD_SET_COOKIE } from '$lib/auth/flash';
import type { SignInRefusal } from '$lib/auth/contract';
import { accessContact } from '$lib/server/access-contact';
import { MAX_AGE_MS, SESSION_COOKIE, signIn } from '$lib/server/session';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ cookies }) => {
	const passwordSet = cookies.get(PASSWORD_SET_COOKIE) ?? null;
	if (passwordSet) cookies.delete(PASSWORD_SET_COOKIE, { path: '/login' });
	return { contact: accessContact(env), passwordSet };
};

const text = (form: FormData, name: string) => {
	const value = form.get(name);
	return typeof value === 'string' ? value : '';
};

export const actions = {
	/** FR-01. Sign-ins and refusals go to the container log only, never the audit log (FR-24). */
	default: async ({ request, cookies }) => {
		const form = await request.formData();
		const email = text(form, 'email').trim();
		const session = await signIn(email, text(form, 'password'), new Date());
		if (!session) {
			console.info(`sign-in refused: ${email.toLowerCase()}`);
			return fail(400, { reason: 'credentials', email } satisfies SignInRefusal);
		}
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

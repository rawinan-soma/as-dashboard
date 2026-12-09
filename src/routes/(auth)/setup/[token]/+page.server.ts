import { fail, redirect } from '@sveltejs/kit';
import { dev } from '$app/environment';
import { env } from '$env/dynamic/private';
import { PASSWORD_SET_COOKIE } from '$lib/auth/flash';
import { passwordRefusal } from '$lib/auth/password-policy';
import type { SetupRefusal } from '$lib/auth/contract';
import { accessContact } from '$lib/server/access-contact';
import { linkHolder, useLink } from '$lib/server/user-store';
import type { Actions, PageServerLoad } from './$types';

export const load = (async ({ params }) => ({
	email: await linkHolder(params.token, new Date()),
	contact: accessContact(env)
})) satisfies PageServerLoad;

const text = (form: FormData, name: string) => {
	const value = form.get(name);
	return typeof value === 'string' ? value : '';
};

export const actions = {
	default: async ({ params, request, cookies }) => {
		if (!(await linkHolder(params.token, new Date()))) {
			return fail(410, { reason: 'link' } satisfies SetupRefusal);
		}
		const form = await request.formData();
		const password = text(form, 'password');
		const refusal = passwordRefusal(password, text(form, 'confirm'));
		if (refusal) return fail(400, refusal satisfies SetupRefusal);

		const email = await useLink(params.token, password, new Date());
		if (!email) return fail(410, { reason: 'link' } satisfies SetupRefusal);
		cookies.set(PASSWORD_SET_COOKIE, email, {
			path: '/login',
			httpOnly: true,
			sameSite: 'lax',
			secure: !dev,
			maxAge: 60
		});
		redirect(303, '/login');
	}
} satisfies Actions;

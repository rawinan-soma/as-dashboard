import { env } from '$env/dynamic/private';
import { PASSWORD_SET_COOKIE } from '$lib/auth/flash';
import { accessContact } from '$lib/server/access-contact';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ cookies }) => {
	const passwordSet = cookies.get(PASSWORD_SET_COOKIE) ?? null;
	if (passwordSet) cookies.delete(PASSWORD_SET_COOKIE, { path: '/login' });
	return { contact: accessContact(env), passwordSet };
};

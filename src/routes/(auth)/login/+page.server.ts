import { env } from '$env/dynamic/private';
import { accessContact } from '$lib/server/access-contact';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({ contact: accessContact(env) });

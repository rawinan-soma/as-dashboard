import type { AccessContact } from '$lib/auth/contract';

type Env = Record<string, string | undefined>;

/** Reads the contact from server env, so no real name or number sits in the repository (NFR-04). */
export function accessContact(env: Env): AccessContact | null {
	const read = (key: string) => env[key]?.trim() || null;
	const contact = {
		name: read('ACCESS_CONTACT_NAME'),
		phone: read('ACCESS_CONTACT_PHONE'),
		email: read('ACCESS_CONTACT_EMAIL')
	};
	return contact.name || contact.phone || contact.email ? contact : null;
}

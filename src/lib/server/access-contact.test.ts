import { describe, expect, it } from 'vitest';
import { accessContact } from './access-contact';

describe('accessContact', () => {
	it('is null when no contact is configured, so the page falls back to the generic line', () => {
		expect(accessContact({})).toBeNull();
		expect(accessContact({ ACCESS_CONTACT_NAME: '  ', ACCESS_CONTACT_PHONE: '' })).toBeNull();
	});

	it('keeps only the parts that are set, trimmed', () => {
		expect(
			accessContact({ ACCESS_CONTACT_NAME: ' Test Person ', ACCESS_CONTACT_PHONE: '' })
		).toEqual({ name: 'Test Person', phone: null, email: null });
		expect(accessContact({ ACCESS_CONTACT_EMAIL: 'help@example.org' })).toEqual({
			name: null,
			phone: null,
			email: 'help@example.org'
		});
	});
});

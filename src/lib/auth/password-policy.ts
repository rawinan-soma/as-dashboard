import type { PasswordRefusal } from './contract';

export const MIN_PASSWORD_LENGTH = 12;

/**
 * Common passwords that already meet the length rule, compared lower-cased. Built in, so the check
 * calls no outside service (NFR-02).
 */
const COMMON_PASSWORDS = new Set([
	'123456789012',
	'1234567890123',
	'12345678901234',
	'123456789123',
	'111111111111',
	'000000000000',
	'123123123123',
	'121212121212',
	'987654321098',
	'aaaaaaaaaaaa',
	'abcdefghijkl',
	'abcd12345678',
	'abc123456789',
	'abcabcabcabc',
	'qwertyuiop12',
	'qwertyuiop123',
	'qwertyuiopas',
	'qwerty123456',
	'1qaz2wsx3edc',
	'1q2w3e4r5t6y',
	'zaq12wsxcde3',
	'asdfghjkl123',
	'password1234',
	'password123!',
	'password12345',
	'passwordpassword',
	'p@ssw0rd1234',
	'p@ssword1234',
	'iloveyou1234',
	'letmein12345',
	'welcome12345',
	'welcome@1234',
	'admin1234567',
	'administrator',
	'changeme1234',
	'football1234',
	'sunshine1234',
	'princess1234',
	'monkey123456',
	'dragon123456',
	'baseball1234',
	'superman1234',
	'trustno11234',
	'thailand1234',
	'bangkok12345',
	'chiangrai1234'
]);

/** Checks in a fixed order (length, then the common list, then the two fields matching), so the page names one problem at a time. */
export function passwordRefusal(password: string, confirm: string): PasswordRefusal | null {
	if ([...password].length < MIN_PASSWORD_LENGTH) return { reason: 'too-short' };
	if (COMMON_PASSWORDS.has(password.toLowerCase())) return { reason: 'common' };
	if (password !== confirm) return { reason: 'mismatch' };
	return null;
}

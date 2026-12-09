import { describe, expect, it } from 'vitest';
import { passwordRefusal } from './password-policy';

const accept = (password: string) => passwordRefusal(password, password);

describe('passwordRefusal (NFR-02)', () => {
	it('refuses 11 characters and accepts 12', () => {
		expect(accept('kp4-ralu-9xw')).toBeNull();
		expect(accept('kp4-ralu-9x')).toEqual({ reason: 'too-short' });
	});

	it('counts characters, not UTF-16 units, so 11 Thai or emoji characters are still too short', () => {
		expect(accept('😀'.repeat(11))).toEqual({ reason: 'too-short' });
		expect(accept('😀'.repeat(12))).toBeNull();
		expect(accept('สารหนูในน้ำบาดาล')).toBeNull();
	});

	it('refuses a password from the built-in list in any letter case', () => {
		expect(accept('123456789012')).toEqual({ reason: 'common' });
		expect(accept('Password1234')).toEqual({ reason: 'common' });
		expect(accept('QWERTYUIOP12')).toEqual({ reason: 'common' });
	});

	it('refuses a confirmation that does not match', () => {
		expect(passwordRefusal('kp4-ralu-9xw', 'kp4-ralu-9xW')).toEqual({ reason: 'mismatch' });
	});

	it('names the length problem before a mismatch, and the common one before a mismatch', () => {
		expect(passwordRefusal('short', 'other')).toEqual({ reason: 'too-short' });
		expect(passwordRefusal('password1234', 'different123')).toEqual({ reason: 'common' });
	});
});

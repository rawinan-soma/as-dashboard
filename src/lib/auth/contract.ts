/** Why a sign-in was refused, as the sign-in page (SC-01) shows it. */
export type SignInRefusal =
	/** Wrong email or wrong password: one message for both, never which one (OQ-22). */
	| { reason: 'credentials'; email: string }
	/** The (account, IP) pair or the IP is blocked (FR-04); the page says how long to wait (OQ-49). */
	| { reason: 'throttled'; email: string; waitMinutes: number };

/** Who to ask for a new password setup link, since there is no self-service path (FR-01, X12). */
export interface AccessContact {
	name: string | null;
	phone: string | null;
	email: string | null;
}

export function refusalMessage(refusal: SignInRefusal): string {
	switch (refusal.reason) {
		case 'credentials':
			return 'อีเมลหรือรหัสผ่านไม่ถูกต้อง';
		case 'throttled':
			return `เข้าระบบไม่สำเร็จหลายครั้งเกินไป รอ ${refusal.waitMinutes} นาทีแล้วลองใหม่`;
	}
}

/** Why a new password was refused (NFR-02). The link stays usable after each of these (FR-02). */
export type PasswordRefusal =
	{ reason: 'too-short' } | { reason: 'common' } | { reason: 'mismatch' };

/** Why the set-password page (SC-02) refused: a password reason, or a link that no longer works. */
export type SetupRefusal = PasswordRefusal | { reason: 'link' };

/** The password field a refusal points at, so the page marks and focuses only that one. */
export type PasswordField = 'password' | 'confirm';

export function faultyField(refusal: PasswordRefusal): PasswordField {
	return refusal.reason === 'mismatch' ? 'confirm' : 'password';
}

export function setupRefusalMessage(refusal: PasswordRefusal): string {
	switch (refusal.reason) {
		case 'too-short':
			return 'รหัสผ่านต้องมีอย่างน้อย 12 ตัวอักษร';
		case 'common':
			return 'รหัสผ่านนี้ใช้กันทั่วไปและเดาง่าย เลือกรหัสผ่านอื่น';
		case 'mismatch':
			return 'รหัสผ่านทั้งสองช่องไม่ตรงกัน';
	}
}

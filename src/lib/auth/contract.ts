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

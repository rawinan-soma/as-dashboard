import { describe, expect, it } from 'vitest';
import { errorCopy } from './error-copy';

describe('errorCopy', () => {
	it('tells a viewer an admin page is for admins only', () => {
		expect(errorCopy(403, 'หน้านี้สำหรับผู้ดูแลเท่านั้น').title).toBe('หน้านี้สำหรับผู้ดูแลเท่านั้น');
	});

	it('keeps a page-specific Thai 404 message as the title', () => {
		expect(errorCopy(404, 'ไม่มีหน้านี้ในบันทึกการกระทำ').title).toBe('ไม่มีหน้านี้ในบันทึกการกระทำ');
	});

	it("replaces SvelteKit's English defaults with Thai", () => {
		expect(errorCopy(404, 'Not Found').title).toBe('ไม่พบหน้านี้');
		expect(errorCopy(400, 'Bad Request').title).toBe('คำขอนี้ใช้ไม่ได้');
	});

	it('never shows the raw message of a server error', () => {
		expect(errorCopy(500, 'ข้อความภายใน').title).toBe('ระบบขัดข้อง');
	});
});

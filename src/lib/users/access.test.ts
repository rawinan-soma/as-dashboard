import { describe, expect, it } from 'vitest';
import { accessLabel } from './access';

const now = new Date('2026-12-09T03:00:00Z');
const later = '2026-12-11T07:30:00Z';
const earlier = '2026-12-08T07:30:00Z';

describe('accessLabel', () => {
	it('says when a pending user can still use the link, in Bangkok time and the Buddhist era', () => {
		expect(accessLabel({ hasPassword: false, linkExpiresAt: later }, now)).toEqual({
			password: 'รอตั้งรหัสผ่าน',
			link: 'ลิงก์ใช้ได้ถึง 11 ธ.ค. 2569 14:30'
		});
	});

	it('tells an expired link from no link at all', () => {
		expect(accessLabel({ hasPassword: false, linkExpiresAt: earlier }, now)).toEqual({
			password: 'รอตั้งรหัสผ่าน',
			link: 'ลิงก์หมดอายุแล้ว'
		});
		expect(accessLabel({ hasPassword: false, linkExpiresAt: null }, now)).toEqual({
			password: 'รอตั้งรหัสผ่าน',
			link: 'ไม่มีลิงก์'
		});
	});

	it('treats a link that expires this instant as expired', () => {
		expect(accessLabel({ hasPassword: false, linkExpiresAt: now.toISOString() }, now).link).toBe(
			'ลิงก์หมดอายุแล้ว'
		);
	});

	it('notes a newer usable link beside a set password, and drops it once it expires', () => {
		expect(accessLabel({ hasPassword: true, linkExpiresAt: later }, now)).toEqual({
			password: 'ตั้งรหัสผ่านแล้ว',
			link: 'มีลิงก์ใหม่ใช้ได้ถึง 11 ธ.ค. 2569 14:30'
		});
		expect(accessLabel({ hasPassword: true, linkExpiresAt: earlier }, now)).toEqual({
			password: 'ตั้งรหัสผ่านแล้ว',
			link: null
		});
		expect(accessLabel({ hasPassword: true, linkExpiresAt: null }, now).link).toBeNull();
	});
});

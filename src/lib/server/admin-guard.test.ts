import { describe, expect, it } from 'vitest';
import { mayAccess } from './admin-guard';

describe('admin route guard (SC-08)', () => {
	it('refuses a viewer on the admin routes', () => {
		expect(mayAccess('/admin', 'viewer')).toBe(false);
		expect(mayAccess('/admin/import/[id]', 'viewer')).toBe(false);
	});

	it('refuses a viewer on an admin route inside a route group', () => {
		expect(mayAccess('/(app)/admin', 'viewer')).toBe(false);
		expect(mayAccess('/(app)/admin/users', 'viewer')).toBe(false);
	});

	it('lets an admin through', () => {
		expect(mayAccess('/admin', 'admin')).toBe(true);
		expect(mayAccess('/admin/import/[id]', 'admin')).toBe(true);
	});

	it('does not match a route that only starts with the same letters', () => {
		expect(mayAccess('/administrator', 'viewer')).toBe(true);
		expect(mayAccess('/(admin)/reports', 'viewer')).toBe(true);
	});

	it('lets any request without a matched route through to the 404', () => {
		expect(mayAccess(null, 'viewer')).toBe(true);
	});

	it('lets a viewer open the map', () => {
		expect(mayAccess('/', 'viewer')).toBe(true);
	});
});

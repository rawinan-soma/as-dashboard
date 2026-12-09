import { describe, expect, it } from 'vitest';
import { mayAccess, passesHook } from './admin-guard';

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

describe('the hook gate in front of the admin page guard (SC-08)', () => {
	const viewer = {
		routeId: '/(app)/admin/users',
		role: 'viewer',
		isEndpoint: false,
		isDataRequest: false
	} as const;

	it('lets a viewer opening an admin page through to the page guard', () => {
		expect(passesHook({ ...viewer, method: 'GET' })).toBe(true);
		expect(passesHook({ ...viewer, method: 'HEAD' })).toBe(true);
	});

	it("refuses a viewer a client navigation's page data", () => {
		expect(passesHook({ ...viewer, method: 'GET', isDataRequest: true })).toBe(false);
	});

	it('refuses a viewer posting to an admin form action', () => {
		expect(passesHook({ ...viewer, method: 'POST' })).toBe(false);
	});

	it('refuses a viewer every method on an admin endpoint', () => {
		const download = { ...viewer, routeId: '/(app)/admin/import/[id=integer]', isEndpoint: true };
		expect(passesHook({ ...download, method: 'GET' })).toBe(false);
		expect(passesHook({ ...download, method: 'POST' })).toBe(false);
	});

	it('lets an admin post to an admin form action', () => {
		expect(passesHook({ ...viewer, role: 'admin', method: 'POST' })).toBe(true);
	});
});

import { afterEach, describe, expect, it, vi } from 'vitest';
import { requireDatabaseUrl } from './client';

describe('DATABASE_URL check (#23)', () => {
	it('accepts a postgres URL', () => {
		const url = 'postgres://as_dashboard_app:pw@127.0.0.1:5433/as_dashboard';
		expect(requireDatabaseUrl({ DATABASE_URL: url })).toBe(url);
	});

	it('refuses a missing, empty, malformed or non-postgres value', () => {
		expect(() => requireDatabaseUrl({})).toThrow('DATABASE_URL is not set');
		expect(() => requireDatabaseUrl({ DATABASE_URL: '' })).toThrow('DATABASE_URL is not set');
		expect(() => requireDatabaseUrl({ DATABASE_URL: 'as_dashboard' })).toThrow('not a URL');
		expect(() => requireDatabaseUrl({ DATABASE_URL: 'mysql://x@h/db' })).toThrow('postgres://');
	});
});

describe('server start', () => {
	afterEach(() => {
		vi.unstubAllEnvs();
		vi.resetModules();
	});

	it('refuses to start without DATABASE_URL', async () => {
		vi.stubEnv('DATABASE_URL', undefined);
		vi.resetModules();
		await expect(import('../../../hooks.server')).rejects.toThrow('DATABASE_URL is not set');
	});

	it('starts with it', async () => {
		vi.stubEnv('DATABASE_URL', 'postgres://as_dashboard_app:pw@127.0.0.1:5433/as_dashboard');
		vi.resetModules();
		await expect(import('../../../hooks.server')).resolves.toHaveProperty('handle');
	});
});

// The suite's own database on the local PostgreSQL, which serve.ts creates and teardown.ts drops.
export const DATABASE = 'as_dashboard_e2e';

// Seed users (NFR-06: made up) with passwords made up for this suite, set only on DATABASE.
export const ACCOUNTS = {
	admin: { email: 'admin@dev.local', password: 'e2e-admin-pass-32' },
	viewer: { email: 'pimchanok.s@sso-mcr.example', password: 'e2e-viewer-pass-32' }
};

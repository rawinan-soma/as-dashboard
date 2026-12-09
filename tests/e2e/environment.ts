import { SIGN_IN_EMAILS } from '../../src/lib/server/db/seed.ts';

// The suite's own database on the local PostgreSQL, which serve.ts creates and teardown.ts drops.
export const DATABASE = 'as_dashboard_e2e';

// Passwords made up for this suite, set only on DATABASE.
export const ACCOUNTS = {
	admin: { email: SIGN_IN_EMAILS.admin, password: 'e2e-admin-pass-32' },
	viewer: { email: SIGN_IN_EMAILS.viewer, password: 'e2e-viewer-pass-32' }
};

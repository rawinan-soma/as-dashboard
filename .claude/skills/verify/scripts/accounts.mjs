// The two accounts a verification run signs in as: the seed users in SIGN_IN_EMAILS (NFR-06: made
// up). The passwords are made up for this skill and work only on a launch's own database, which
// `database.mjs create` gives them. No journey changes these two users.
import { SIGN_IN_EMAILS } from '../../../../src/lib/server/db/seed.ts';

export const ACCOUNTS = {
	admin: { email: SIGN_IN_EMAILS.admin, password: 'verify-admin-pass-27' },
	viewer: { email: SIGN_IN_EMAILS.viewer, password: 'verify-viewer-pass-27' }
};

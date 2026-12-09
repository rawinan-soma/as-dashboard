// The two accounts a verification run signs in as. Both are seed users (NFR-06: made up); the
// passwords are made up for this skill and work only on a launch's own database, which
// `database.mjs create` gives them. No journey changes these two users.
export const ACCOUNTS = {
	admin: { email: 'admin@dev.local', password: 'verify-admin-pass-27' },
	viewer: { email: 'pimchanok.s@sso-mcr.example', password: 'verify-viewer-pass-27' }
};

/**
 * The one email rule of the app, the same as the `authorized_users` checks: an email is stored and
 * compared trimmed and lower-cased, and it must hold an `@`. Imported by the first-admin command,
 * which Node runs without SvelteKit's aliases, so this file imports nothing.
 */
export const normalEmail = (raw: string) => raw.trim().toLowerCase();

export const hasAt = (email: string) => email.includes('@');

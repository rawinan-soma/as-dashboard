import { expect, test, type Page } from '@playwright/test';
import { ACCOUNTS } from './environment.ts';

/**
 * Posts the sign-in form as `role` and keeps the session cookie in the page's context, without
 * opening a page, so a test can time the first page it opens.
 */
export async function signIn(page: Page, role: keyof typeof ACCOUNTS): Promise<void> {
	const { baseURL } = test.info().project.use;
	const response = await page.request.post('/login', {
		form: ACCOUNTS[role],
		// Asks for the page, as a browser's form post does; SvelteKit answers `*/*` with JSON.
		headers: { origin: new URL(baseURL!).origin, accept: 'text/html' },
		maxRedirects: 0
	});
	expect(response.status(), `sign-in as ${role}`).toBe(303);
}

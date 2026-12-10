import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
const CI = Boolean(process.env.CI);

export default defineConfig({
	testDir: 'tests/e2e',
	globalTeardown: './tests/e2e/teardown.ts',
	// The flows share one database and one import replaces the data, and the timings need the
	// machine to themselves, so the tests run one at a time.
	workers: 1,
	forbidOnly: CI,
	retries: 0,
	reporter: CI ? [['list'], ['github']] : 'list',
	use: {
		baseURL: `http://127.0.0.1:${PORT}`,
		locale: 'th-TH',
		// Every request comes from a made-up client IP: the built server takes the client IP from this
		// header, as behind Cloudflare, and refuses a request without it.
		extraHTTPHeaders: { 'cf-connecting-ip': '192.0.2.32' },
		trace: 'retain-on-failure'
	},
	// The narrowest screen the app supports (NFR-13), in the browsers it supports (NFR-13, OQ-12).
	projects: [
		{
			name: 'chromium',
			use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } }
		},
		{
			name: 'firefox',
			use: { ...devices['Desktop Firefox'], viewport: { width: 1280, height: 800 } }
		}
	],
	webServer: {
		command: 'pnpm build && node tests/e2e/serve.ts',
		url: `http://127.0.0.1:${PORT}/login`,
		env: { PORT: String(PORT) },
		timeout: 300_000,
		stdout: 'ignore',
		stderr: 'pipe'
	}
});

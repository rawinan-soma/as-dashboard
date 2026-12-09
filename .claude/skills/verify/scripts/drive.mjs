#!/usr/bin/env node
// Usage: node .claude/skills/verify/scripts/drive.mjs <port> <journey> [--headed]
import { access, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { ACCOUNTS } from './accounts.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const journeysDir = join(here, '..', 'journeys');
const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();

const [port, name] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const headed = process.argv.includes('--headed');
const available = (await readdir(journeysDir)).map((f) => f.replace(/\.mjs$/, ''));
if (!port || !available.includes(name)) {
	console.error(`usage: drive.mjs <port> <journey> [--headed]\njourneys: ${available.join(', ')}`);
	process.exit(2);
}

const journey = await import(join(journeysDir, `${name}.mjs`));
// `admin` or `viewer` signs in as that account in accounts.mjs; `none` drives without a session.
const { role } = journey;
if (role !== 'none' && !ACCOUNTS[role]) {
	console.error(`journey ${name} has role ${role}; expected admin, viewer or none`);
	process.exit(2);
}
const run = join(root, '.verify', 'run', port);
if (!(await access(join(run, 'database')).then(() => true, () => false))) {
	console.error(`no instance started by launch.sh on port ${port}`);
	process.exit(2);
}

// A journey that needs the production server settings (the client IP from `cf-connecting-ip`, the
// body size limit) exports `launch`, the modes it runs on, such as `['built', 'compose']`.
const mode = (await readFile(join(run, 'mode'), 'utf8').catch(() => 'dev')).trim();
const launches = [journey.launch ?? []].flat();
if (launches.length > 0 && !launches.includes(mode)) {
	const want = launches.map((launch) => `--${launch}`).join(' or ');
	console.error(`journey ${name} needs an instance from launch.sh ${port} ${want}; this one is ${mode}`);
	process.exit(2);
}

// A journey that needs a database with no user exports `users = 'none'` (launch.sh --no-users).
const users = (await readFile(join(run, 'users'), 'utf8').catch(() => 'seed')).trim();
if ((journey.users ?? 'seed') !== users) {
	const want = journey.users === 'none' ? 'launch.sh <port> --no-users' : 'launch.sh <port> without --no-users';
	console.error(`journey ${name} needs an instance from ${want}; this one has users=${users}`);
	process.exit(2);
}

/** The server's log so far: the app container's output on a --compose launch, else `<run>/log`. */
async function serverLog() {
	if (mode !== 'compose') return readFile(join(run, 'log'), 'utf8');
	const project = (await readFile(join(run, 'project'), 'utf8')).trim();
	return execFileSync('docker', ['compose', '-p', project, 'logs', '--no-color', '--no-log-prefix', 'app'], {
		encoding: 'utf8'
	});
}

const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const evidence = join(root, '.verify', 'evidence', `${stamp}-${name}`);
await mkdir(evidence, { recursive: true });

const base = `http://127.0.0.1:${port}`;
const browser = await chromium.launch({ headless: !headed });
// 1280 px is the narrowest screen the app supports (NFR-13), so a journey proves the tightest layout.
// Every request comes from a made-up client IP: a built server takes it from `cf-connecting-ip`
// and refuses a request without it; the dev server ignores the header. A journey can act from
// another IP with `context.setExtraHTTPHeaders`.
const DEFAULT_IP = '192.0.2.10';
const contextOptions = {
	locale: 'th-TH',
	viewport: { width: 1280, height: 800 },
	extraHTTPHeaders: { 'cf-connecting-ip': DEFAULT_IP }
};

/**
 * The browser state of `role`, signed in through `/login` as a user would. It is saved per launch
 * and reused while its session lasts; sessions live in the launch's database, so they survive
 * `restart.sh` and end with `stop.sh`.
 */
async function signedInState(role) {
	const saved = join(run, `${role}.json`);
	if (await access(saved).then(() => true, () => false)) {
		const probe = await browser.newContext({ ...contextOptions, storageState: saved });
		const answer = await probe.request.get(`${base}/`, { maxRedirects: 0 });
		await probe.close();
		if (answer.status() === 200) return saved;
	}
	const signIn = await browser.newContext(contextOptions);
	const page = await signIn.newPage();
	await page.goto(`${base}/login`, { waitUntil: 'networkidle' });
	await page.locator('#email').fill(ACCOUNTS[role].email);
	await page.locator('#password').fill(ACCOUNTS[role].password);
	await page.getByRole('button', { name: 'เข้าระบบ' }).click();
	await page.waitForURL(`${base}/`);
	await signIn.storageState({ path: saved });
	await signIn.close();
	return saved;
}

const context = await browser.newContext({
	...contextOptions,
	...(role === 'none' ? {} : { storageState: await signedInState(role) })
});
// Map tiles come from openstreetmap.org; a verification run never calls outside services.
await context.route(/tile\.openstreetmap\.org/, (route) => route.abort());
await context.tracing.start({ screenshots: true, snapshots: true });
const page = await context.newPage();
const consoleErrors = [];
// Aborted tile requests log ERR_FAILED. A journey may export `expectedConsole`, a RegExp for errors
// its own path causes on purpose, such as a 403 it asserts.
const ignored = (text) => /ERR_FAILED/.test(text) || journey.expectedConsole?.test(text);
page.on(
	'console',
	(m) => m.type() === 'error' && !ignored(m.text()) && consoleErrors.push(m.text())
);
page.on('pageerror', (e) => consoleErrors.push(String(e)));

const steps = [];
const step = async (label, target = page) => {
	const file = `${String(steps.length + 1).padStart(2, '0')}-${label}.png`;
	await target.screenshot({ path: join(evidence, file), fullPage: true });
	steps.push({ label, file, url: target.url() });
	console.log(`step ${file}`);
};
const facts = {};
const note = (key, value) => {
	facts[key] = value;
	console.log(`fact ${key}=${JSON.stringify(value)}`);
};

// A click before hydration does nothing, so a journey opens pages through `open`, which waits for
// the dev server to stop sending modules.
const open = async (path, target = page) => {
	const response = await target.goto(`${base}${path}`, { waitUntil: 'networkidle' });
	return response;
};

let error = null;
try {
	await journey.run({ page, context, base, evidence, run, mode, serverLog, open, step, note });
	if (consoleErrors.length) throw new Error(`browser errors: ${consoleErrors.join(' | ')}`);
} catch (e) {
	error = e instanceof Error ? e.stack : String(e);
	await page.screenshot({ path: join(evidence, 'failure.png'), fullPage: true }).catch(() => {});
}
await context.tracing.stop({ path: join(evidence, 'trace.zip') });
await browser.close();

const summary = { journey: name, role, base, ok: error === null, steps, facts, error };
await writeFile(join(evidence, 'summary.json'), JSON.stringify(summary, null, '\t'));
console.log(`${summary.ok ? 'PASS' : 'FAIL'} ${name} evidence=${evidence}`);
if (error) console.error(error);
process.exit(summary.ok ? 0 : 1);

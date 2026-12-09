#!/usr/bin/env node
// Usage: node .claude/skills/verify/scripts/drive.mjs <port> <journey> [--headed]
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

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
const role = (
	await readFile(join(root, '.verify', 'run', port, 'role'), 'utf8').catch(() => '')
).trim();
if (!role) {
	console.error(`no instance started by launch.sh on port ${port}`);
	process.exit(2);
}
if (journey.role !== role) {
	console.error(`journey ${name} needs a ${journey.role} instance; port ${port} runs ${role}`);
	process.exit(2);
}

const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const evidence = join(root, '.verify', 'evidence', `${stamp}-${name}`);
await mkdir(evidence, { recursive: true });

const browser = await chromium.launch({ headless: !headed });
// 1280 px is the narrowest screen the app supports (NFR-13), so a journey proves the tightest layout.
const context = await browser.newContext({
	locale: 'th-TH',
	viewport: { width: 1280, height: 800 }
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
const base = `http://127.0.0.1:${port}`;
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
	await journey.run({ page, context, base, evidence, open, step, note });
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

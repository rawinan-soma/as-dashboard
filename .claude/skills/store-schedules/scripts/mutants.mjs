#!/usr/bin/env node
// Usage: node .claude/skills/store-schedules/scripts/mutants.mjs
// Breaks the real store code one way at a time, runs the schedule check, and restores the file.
// A mutant counts as KILLED only when the check fails on the property that mutant breaks.
// A missing anchor means the code moved: update the mutant.
import { readFile, writeFile } from 'node:fs/promises';
import { spawn, execFileSync } from 'node:child_process';
import { join } from 'node:path';

const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();

const MUTANTS = [
	{
		name: 'user store skips the queue',
		file: 'src/lib/server/user-store.ts',
		from: 'const changes = oneAtATime();',
		to: 'const changes = <T>(change: () => Promise<T>) => change();',
		breaks: /one users change at a time/
	},
	{
		name: 'user store swaps before its audit append',
		file: 'src/lib/server/user-store.ts',
		from: '\tawait appendAudit(actor, now, event);\n\tstate = next;',
		to: '\tstate = next;\n\tawait appendAudit(actor, now, event);',
		breaks: /invisible until its audit append ends/
	},
	{
		name: 'user store awaits work outside the gate',
		file: 'src/lib/server/user-store.ts',
		from: '\tawait appendAudit(actor, now, event);\n\tstate = next;',
		to: '\tawait new Promise((resolve) => setTimeout(resolve, 0));\n\tawait appendAudit(actor, now, event);\n\tstate = next;',
		breaks: /ungated async work/
	},
	{
		name: 'data store skips the queue',
		file: 'src/lib/server/data-store.ts',
		from: 'const changes = oneAtATime();',
		to: 'const changes = <T>(change: () => Promise<T>) => change();',
		breaks: /one data change at a time/
	},
	{
		name: 'data store swaps before its audit append',
		file: 'src/lib/server/data-store.ts',
		from: '\t\tawait audit?.(record);\n\t\tstate = next;',
		to: '\t\tstate = next;\n\t\tawait audit?.(record);',
		breaks: /invisible until its audit append ends/
	},
	{
		name: 'a rejected change blocks the queue',
		file: 'src/lib/server/one-at-a-time.ts',
		from: 'last = run.catch(() => undefined);',
		to: 'last = run;',
		breaks: /is not refused by an earlier failed append/
	}
];

const covered = [...new Set(MUTANTS.map((m) => m.file))];
const dirty = execFileSync('git', ['status', '--porcelain', '--', ...covered], {
	cwd: root,
	encoding: 'utf8'
}).trim();
if (dirty) {
	console.error(`refusing to start: these files have uncommitted changes\n${dirty}`);
	console.error('commit or set them aside first; a leftover mutant would look like your own edit');
	process.exit(2);
}

let restore = null;
let child = null;
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
	process.on(signal, async () => {
		child?.kill('SIGTERM');
		await restore?.();
		console.error(`\n${signal}: restored the mutated file, stopping`);
		process.exit(130);
	});
}

const runCheck = () =>
	new Promise((resolve) => {
		let output = '';
		child = spawn('pnpm', ['vitest', '--run', 'src/lib/server/schedules'], { cwd: root });
		child.stdout.on('data', (d) => (output += d));
		child.stderr.on('data', (d) => (output += d));
		child.on('error', (error) => resolve({ error, status: null, output }));
		child.on('close', (status) => resolve({ error: null, status, output }));
	});

let failed = false;
for (const { name, file, from, to, breaks } of MUTANTS) {
	const path = join(root, file);
	const original = await readFile(path, 'utf8');
	if (!original.includes(from)) {
		console.log(`MISSING  ${name}: anchor not found in ${file}`);
		failed = true;
		continue;
	}
	restore = () => writeFile(path, original);
	await writeFile(path, original.replace(from, to));
	let run;
	try {
		run = await runCheck();
	} finally {
		await restore();
		restore = null;
		child = null;
	}
	const reasons = [...run.output.matchAll(/(?:AssertionError|Error): ([^\n]*)/g)].map((m) => m[1]);
	const reason = reasons.find((r) => breaks.test(r));
	if (run.error || run.status === null) {
		console.log(`ERROR    ${name}: the check did not run (${run.error?.message ?? 'killed'})`);
		failed = true;
	} else if (run.status === 0) {
		console.log(`SURVIVED ${name}`);
		failed = true;
	} else if (!reason) {
		console.log(
			`WRONG    ${name}: failed, but not on ${breaks}\n         ${reasons[0] ?? run.output.slice(-400)}`
		);
		failed = true;
	} else {
		console.log(`KILLED   ${name}\n         ${reason.slice(0, 240)}`);
	}
}

const left = execFileSync('git', ['status', '--porcelain', '--', ...covered], {
	cwd: root,
	encoding: 'utf8'
}).trim();
if (left) {
	console.error(`covered files differ from HEAD after the run:\n${left}`);
	failed = true;
}
process.exit(failed ? 1 : 0);

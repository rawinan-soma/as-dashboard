#!/usr/bin/env node
// Usage: node .claude/skills/store-schedules/scripts/mutants.mjs
// Breaks the real store code one way at a time, runs the schedule check, and restores the file.
// Every mutant must fail the check. A missing anchor means the code moved: update the mutant.
import { readFile, writeFile } from 'node:fs/promises';
import { spawnSync, execFileSync } from 'node:child_process';
import { join } from 'node:path';

const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();

const MUTANTS = [
	{
		name: 'user store skips the queue',
		file: 'src/lib/server/user-store.ts',
		from: 'const changes = oneAtATime();',
		to: 'const changes = <T>(change: () => Promise<T>) => change();'
	},
	{
		name: 'user store swaps before its audit append',
		file: 'src/lib/server/user-store.ts',
		from: '\tawait appendAudit(actor, now, event);\n\tstate = next;',
		to: '\tstate = next;\n\tawait appendAudit(actor, now, event);'
	},
	{
		name: 'data store skips the queue',
		file: 'src/lib/server/data-store.ts',
		from: 'const changes = oneAtATime();',
		to: 'const changes = <T>(change: () => Promise<T>) => change();'
	},
	{
		name: 'data store swaps before its audit append',
		file: 'src/lib/server/data-store.ts',
		from: '\t\tawait audit?.(record);\n\t\tstate = next;',
		to: '\t\tstate = next;\n\t\tawait audit?.(record);'
	},
	{
		name: 'a rejected change blocks the queue',
		file: 'src/lib/server/one-at-a-time.ts',
		from: 'last = run.catch(() => undefined);',
		to: 'last = run;'
	}
];

let failed = false;
for (const { name, file, from, to } of MUTANTS) {
	const path = join(root, file);
	const original = await readFile(path, 'utf8');
	if (!original.includes(from)) {
		console.log(`MISSING  ${name}: anchor not found in ${file}`);
		failed = true;
		continue;
	}
	await writeFile(path, original.replace(from, to));
	try {
		const run = spawnSync('pnpm', ['vitest', '--run', 'src/lib/server/schedules'], {
			cwd: root,
			encoding: 'utf8'
		});
		const output = run.stdout + run.stderr;
		const caught = output.match(/AssertionError: ([^\n]*)/)?.[1] ?? '';
		if (run.status === 0) {
			console.log(`SURVIVED ${name}`);
			failed = true;
		} else {
			console.log(`KILLED   ${name}\n         ${caught.slice(0, 240)}`);
		}
	} finally {
		await writeFile(path, original);
	}
}
process.exit(failed ? 1 : 0);

#!/usr/bin/env node
// Usage: node .claude/skills/store-schedules/scripts/mutants.mjs
// Breaks the real store code one way at a time, runs the schedule check, and restores the file.
// A mutant counts as KILLED only when the check fails on the property that mutant breaks.
// A missing anchor means the code moved: update the mutant.
import { readFile, writeFile } from 'node:fs/promises';
import { spawn, execFileSync } from 'node:child_process';
import { join } from 'node:path';

const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();

const STORE = 'src/lib/server/user-store.ts';
const SESSION = 'src/lib/server/session.ts';
const THROTTLE = 'src/lib/server/sign-in-throttle.ts';
const FIRST_ADMIN = 'src/lib/server/first-admin.ts';
const MUTANTS = [
	{
		name: 'the last-admin check takes no row locks',
		file: STORE,
		from: "\t\t\t.orderBy(asc(authorizedUsers.id))\n\t\t\t.for('update');",
		to: '\t\t\t.orderBy(asc(authorizedUsers.id));',
		breaks: /the answer it gets one at a time/
	},
	{
		name: 'the last-admin check reads the admins once',
		file: STORE,
		from: '\tawait lock();\n\tconst rows = await lock();',
		to: '\tconst rows = await lock();',
		breaks: /the answer it gets one at a time/
	},
	{
		name: 'issuing a link takes no lock on the user',
		file: STORE,
		from: '\t\tconst user = await lockUser(tx, userId);\n\t\tif (!user) return NOT_FOUND;\n\t\tconst { token, expiresAt } = await replaceLink(',
		to: '\t\tconst [user] = await tx.select(lockedColumns).from(authorizedUsers).where(eq(authorizedUsers.id, userId));\n\t\tif (!user) return NOT_FOUND;\n\t\tconst { token, expiresAt } = await replaceLink(',
		breaks: /the answer it gets one at a time/
	},
	{
		name: 'adding a user ignores a concurrent add of the same email',
		file: STORE,
		from: '\t\t\t.onConflictDoNothing({ target: authorizedUsers.email })\n',
		to: '',
		breaks: /the answer it gets one at a time/
	},
	{
		name: 'a new user commits before its audit insert',
		file: STORE,
		from: '\t\tconst [user] = await tx\n\t\t\t.insert(authorizedUsers)',
		to: '\t\tconst [user] = await db()\n\t\t\t.insert(authorizedUsers)',
		breaks: /invisible until its audit insert commits/
	},
	{
		name: 'setting a password through a link leaves the sessions',
		file: STORE,
		from: '\t\tawait tx.delete(sessions).where(eq(sessions.userId, link.userId));\n',
		to: '',
		breaks: /no session outlives a password set through a link/
	},
	{
		name: 'sign-in does not check the password is unchanged under the lock',
		file: SESSION,
		from: '\t\tif (locked?.passwordHash !== user.passwordHash) return null;',
		to: '\t\tif (!locked) return null;',
		breaks: /the answer it gets one at a time|no session outlives/
	},
	{
		name: 'sign-in takes no lock on the user',
		file: SESSION,
		from: "\t\t\t.where(eq(authorizedUsers.id, user.id))\n\t\t\t.for('share');",
		to: '\t\t\t.where(eq(authorizedUsers.id, user.id));',
		breaks: /the answer it gets one at a time|no session outlives|sessions end as one at a time/
	},
	{
		name: 'the throttle does not queue attempts from one IP',
		file: THROTTLE,
		from: '\t\tif (!lane) {',
		to: '\t\tif (!lane || lane) {',
		breaks: /one verification at a time per IP/
	},
	{
		name: 'the queue has no cap',
		file: THROTTLE,
		from: '\t\tif (lane.length >= this.queueRule.limit) return Promise.resolve(QUEUE_REFUSAL);\n',
		to: '',
		breaks: /throttled for 1 minute before verification/
	},
	{
		name: 'the cap lets one more attempt wait',
		file: THROTTLE,
		from: 'if (lane.length >= this.queueRule.limit)',
		to: 'if (lane.length > this.queueRule.limit)',
		breaks: /throttled for 1 minute before verification/
	},
	{
		name: 'the cap counts the attempt in progress',
		file: THROTTLE,
		from: 'if (lane.length >= this.queueRule.limit)',
		to: 'if (lane.length + 1 >= this.queueRule.limit)',
		breaks: /the queue lets in got the answer it gets one at a time/
	},
	{
		name: 'the queue wait never runs out',
		file: THROTTLE,
		from: '\t\t\tconst cancel = this.startTimer(this.queueRule.waitMs, () => {',
		to: '\t\t\tconst cancel = this.startTimer(Infinity, () => {',
		breaks: /throttled for 1 minute before verification/
	},
	{
		name: 'an attempt whose wait ran out stays in the queue',
		file: THROTTLE,
		from: '\t\t\t\tlane.splice(lane.indexOf(start), 1);\n',
		to: '',
		breaks: /every attempt finished|throttled for 1 minute before verification|reached verification as one at a time/
	},
	{
		name: 'an attempt that got its turn keeps its wait timer',
		file: THROTTLE,
		from: '\t\t\t\tcancel();\n\t\t\t\tresolve(true);',
		to: '\t\t\t\tresolve(true);',
		breaks: /one wait timer per waiting attempt/
	},
	{
		name: 'the throttle records a failure before verification ends',
		file: THROTTLE,
		from: '\t\tconst value = await signIn();\n\t\tif (value !== null) return { kind: \'signed-in\', value };\n\t\tthis.pairs.fail(pair, now);\n\t\tthis.ips.fail(ip, now);',
		to: '\t\tthis.pairs.fail(pair, now);\n\t\tthis.ips.fail(ip, now);\n\t\tconst value = await signIn();\n\t\tif (value !== null) return { kind: \'signed-in\', value };',
		breaks: /the answers FR-04 gives in order|counts nothing|started the block/
	},
	{
		name: 'the throttle skips the per-IP count',
		file: THROTTLE,
		from: '\t\tthis.ips.fail(ip, now);\n',
		to: '',
		breaks: /the answers FR-04 gives in order/
	},
	{
		name: 'a blocked sign-in still reaches password verification',
		file: THROTTLE,
		from: "\t\tif (blocked) return { kind: 'throttled', waitMinutes: waitMinutes(blocked, now) };",
		to: '',
		breaks: /the answers FR-04 gives in order|refused for a block it found/
	},
	{
		name: 'the IP key keeps every IPv6 address apart',
		file: THROTTLE,
		from: '\tif (isIP(address) !== 6) return ip;',
		to: '\tif (isIP(address) !== 0) return ip;',
		breaks: /the answers FR-04 gives in order/
	},
	{
		name: 'the IP key takes a /48 instead of a /64',
		file: THROTTLE,
		from: '\t\t.slice(0, 4)',
		to: '\t\t.slice(0, 3)',
		breaks: /the answers FR-04 gives in order/
	},
	{
		name: 'the IP key keeps an IPv4-mapped address as IPv6',
		file: THROTTLE,
		from: 'groups[5] === 0xffff',
		to: 'groups[5] === -1',
		breaks: /the answers FR-04 gives in order/
	},
	{
		name: 'the pair count keys by the raw address',
		file: THROTTLE,
		from: '`${normalEmail(email)} ${ipKey(ip)}`',
		to: '`${normalEmail(email)} ${ip}`',
		breaks: /the answers FR-04 gives in order/
	},
	{
		name: 'the queue and the per-IP count key by the raw address',
		file: THROTTLE,
		from: '\t\tconst key = ipKey(ip);',
		to: '\t\tconst key = ip;',
		breaks: /one verification at a time per IP/
	},
	{
		name: 'the first-admin command takes no advisory lock',
		file: FIRST_ADMIN,
		from: "\t\tawait lockForTransaction(tx, 'firstAdmin');\n",
		to: '',
		breaks: /the answer it gets one at a time|exactly one first admin/
	},
	{
		name: 'the first-admin command takes no row locks',
		file: FIRST_ADMIN,
		from: "\t\t\t.orderBy(asc(authorizedUsers.id))\n\t\t\t.for('update');",
		to: '\t\t\t.orderBy(asc(authorizedUsers.id));',
		breaks: /the answer it gets one at a time/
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

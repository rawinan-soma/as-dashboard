#!/usr/bin/env node
// Usage: database.mjs create <port> | drop <port> | url <port>
// One PostgreSQL database per launch, as_dashboard_verify_<port>, on the server named in .env.
// `create` makes it fresh, runs the real migration and seed commands on it, and prints the app's
// DATABASE_URL for it. `drop` removes it. Refuses any server that is not on this machine.
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import postgres from 'postgres';

const [command, port] = process.argv.slice(2);
if (!['create', 'drop', 'url'].includes(command) || !/^\d+$/.test(port ?? '')) {
	console.error('usage: database.mjs create|drop|url <port>');
	process.exit(2);
}
const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
try {
	process.loadEnvFile(join(root, '.env'));
} catch {
	console.error('no .env: copy .env.example to .env and start compose.dev.yaml');
	process.exit(1);
}
const { MIGRATE_DATABASE_URL: owner, DATABASE_URL: app } = process.env;
if (!owner || !app) {
	console.error('.env must set MIGRATE_DATABASE_URL and DATABASE_URL');
	process.exit(1);
}
for (const url of [owner, app]) {
	const { hostname } = new URL(url);
	if (!['localhost', '127.0.0.1', '[::1]'].includes(hostname)) {
		console.error(`refusing ${hostname}: verify runs only against a database on this machine`);
		process.exit(1);
	}
}

const name = `as_dashboard_verify_${port}`;
const on = (url, database) => Object.assign(new URL(url), { pathname: `/${database}` }).toString();

async function asOwner(statement) {
	const sql = postgres(on(owner, 'postgres'), { max: 1, onnotice: () => {} });
	try {
		await sql.unsafe(statement);
	} finally {
		await sql.end();
	}
}

const run = (script, env) =>
	execFileSync(process.execPath, [join(root, 'src/lib/server/db/cli', script)], {
		cwd: root,
		env: { ...process.env, ...env },
		stdio: ['ignore', 'ignore', 'inherit']
	});

if (command === 'create') {
	await asOwner(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
	await asOwner(`CREATE DATABASE ${name}`);
	run('migrate.ts', { MIGRATE_DATABASE_URL: on(owner, name), DATABASE_URL: on(app, name) });
	run('seed.ts', { DATABASE_URL: on(app, name) });
} else if (command === 'drop') {
	await asOwner(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
}
if (command !== 'drop') console.log(on(app, name));

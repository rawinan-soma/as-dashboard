#!/usr/bin/env node
// Usage: database.mjs create <port> [--users=none] | drop <port> | url <port>
// One PostgreSQL database per launch, as_dashboard_verify_<port>, on the server named in .env.
// `create` makes it fresh, runs the real migration and seed commands on it, gives the two
// accounts in accounts.mjs their passwords, and prints the app's DATABASE_URL for it. With
// `--users=none` it then deletes every user instead, as on a fresh install. `drop`
// removes it. The app's own helpers refuse any server not on this
// machine.
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { hash } from '@node-rs/argon2';
import { ACCOUNTS } from './accounts.mjs';

const [command, port] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const noUsers = process.argv.includes('--users=none');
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
const { asOwner, localUrls, withDatabase } = await import(
	join(root, 'src/lib/server/db/local.ts')
);

const name = `as_dashboard_verify_${port}`;
const { owner, app } = localUrls();
const drop = () => asOwner((sql) => sql.unsafe(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`));

const run = (script, env) =>
	execFileSync(process.execPath, [join(root, 'src/lib/server/db/cli', script)], {
		cwd: root,
		env: { ...process.env, ...env },
		stdio: ['ignore', 'ignore', 'inherit']
	});

if (command === 'create') {
	await drop();
	await asOwner((sql) => sql.unsafe(`CREATE DATABASE ${name}`));
	run('migrate.ts', { MIGRATE_DATABASE_URL: withDatabase(owner, name) });
	run('seed.ts', { DATABASE_URL: withDatabase(app, name) });
	await asOwner(async (sql) => {
		if (noUsers) {
			await sql`TRUNCATE authorized_users, password_setup_links, sessions RESTART IDENTITY`;
			return;
		}
		for (const { email, password } of Object.values(ACCOUNTS)) {
			const [user] =
				await sql`UPDATE authorized_users SET password_hash = ${await hash(password)} WHERE email = ${email} RETURNING id`;
			if (!user) throw new Error(`the seed has no ${email}`);
		}
	}, name);
} else if (command === 'drop') {
	await drop();
}
if (command !== 'drop') console.log(withDatabase(app, name));

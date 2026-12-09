#!/usr/bin/env node
// Usage: database.mjs create <port> [--users=none] | seed <port> | drop <port> | url <port>
// One PostgreSQL database per launch, as_dashboard_verify_<port>, on the server named in .env.
// `create` makes it fresh, runs the real migration and seed commands on it, gives the two
// accounts in accounts.mjs their passwords, and prints the app's DATABASE_URL for it. With
// `--users=none` it then deletes every user instead, as on a fresh install. `seed` runs only the
// seed and the passwords, on the database the two URLs in the environment already name (the
// Compose project's, which its migrate service has migrated). `drop` removes it. The app's own
// helpers refuse any server not on this machine.
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { ACCOUNTS } from './accounts.mjs';

const [command, port] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const users = process.argv.includes('--users=none') ? 'none' : Object.values(ACCOUNTS);
if (!['create', 'seed', 'drop', 'url'].includes(command) || !/^\d+$/.test(port ?? '')) {
	console.error('usage: database.mjs create|seed|drop|url <port>');
	process.exit(2);
}
const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
try {
	process.loadEnvFile(join(root, '.env'));
} catch {
	console.error('no .env: copy .env.example to .env and start compose.dev.yaml');
	process.exit(1);
}
const { createDatabase, dropDatabase, localUrls, seedDatabase, withDatabase } = await import(
	join(root, 'src/lib/server/db/local.ts')
);

const name = `as_dashboard_verify_${port}`;
const { owner, app } = localUrls();

if (command === 'create') {
	await createDatabase(name);
	await seedDatabase(name, users);
} else if (command === 'seed') {
	await seedDatabase(owner.pathname.slice(1), users);
} else if (command === 'drop') {
	await dropDatabase(name);
}
if (command === 'seed') console.log(app.toString());
else if (command !== 'drop') console.log(withDatabase(app, name));

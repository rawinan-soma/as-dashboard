/**
 * The suite's web server: a fresh database on the local PostgreSQL, migrated and seeded by the
 * real commands, then the built app (`pnpm build` first) with the production server settings of
 * compose.yaml.
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { ACCOUNTS, DATABASE } from './environment.ts';
import {
	createDatabase,
	localUrls,
	seedDatabase,
	withDatabase
} from '../../src/lib/server/db/local.ts';

const port = process.env.PORT ?? '4173';

if (existsSync('.env')) process.loadEnvFile('.env');
await createDatabase(DATABASE);
await seedDatabase(DATABASE, Object.values(ACCOUNTS));

const server = spawn(process.execPath, ['build'], {
	stdio: 'inherit',
	env: {
		...process.env,
		DATABASE_URL: withDatabase(localUrls().app, DATABASE),
		PORT: port,
		HOST: '127.0.0.1',
		ORIGIN: `http://127.0.0.1:${port}`,
		ADDRESS_HEADER: 'cf-connecting-ip',
		BODY_SIZE_LIMIT: '12M'
	}
});
server.on('exit', (code) => process.exit(code ?? 1));

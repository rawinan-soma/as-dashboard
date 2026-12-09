import { existsSync } from 'node:fs';
import { DATABASE } from './environment.ts';
import { dropDatabase } from '../../src/lib/server/db/local.ts';

export default async function teardown(): Promise<void> {
	if (existsSync('.env')) process.loadEnvFile('.env');
	await dropDatabase(DATABASE);
}

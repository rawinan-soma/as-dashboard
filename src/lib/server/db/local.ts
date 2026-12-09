/**
 * The development PostgreSQL on this machine, for the tests and the verify skill, which create and
 * drop databases on it. Both refuse any server that is not on this machine.
 */
import postgres from 'postgres';

const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]']);

/** The owner and app URLs from the environment (`.env`), on this machine only. */
export function localUrls(): { owner: URL; app: URL } {
	const { MIGRATE_DATABASE_URL: owner, DATABASE_URL: app } = process.env;
	if (!owner || !app) {
		throw new Error(
			'Set MIGRATE_DATABASE_URL and DATABASE_URL: docker compose -f compose.dev.yaml up -d --wait, then copy .env.example to .env'
		);
	}
	const urls = { owner: new URL(owner), app: new URL(app) };
	for (const url of Object.values(urls)) {
		if (!LOOPBACK.has(url.hostname)) {
			throw new Error(
				`Refusing ${url.host}: this creates and drops databases, so only on localhost`
			);
		}
	}
	return urls;
}

/** The same server and role, on another database. */
export function withDatabase(url: URL, name: string): string {
	const next = new URL(url);
	next.pathname = `/${name}`;
	return next.toString();
}

/** Runs `run` as the schema owner on `database` (by default the server's `postgres` database). */
export async function asOwner<T>(
	run: (sql: postgres.Sql) => Promise<T>,
	database = 'postgres'
): Promise<T> {
	const sql = postgres(withDatabase(localUrls().owner, database), {
		max: 1,
		onnotice: () => {}
	});
	try {
		return await run(sql);
	} finally {
		await sql.end();
	}
}

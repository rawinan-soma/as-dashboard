/**
 * `pnpm admin:create <email>`, or `node src/lib/server/db/cli/create-admin.ts <email>` inside the
 * app container: the operator's way in on a fresh install (FR-09, TD-09). It prints the setup link
 * on stdout and nothing else there; every other line goes to stderr and never holds the link
 * (OQ-07). Exit codes: 0 link printed, 1 refused or failed, 2 called wrongly.
 */
import { createFirstAdmin } from '../../first-admin.ts';
import { connect, requireDatabaseUrl } from '../client.ts';

function fail(message: string): never {
	console.error(message);
	process.exit(2);
}

const args = process.argv.slice(2);
if (args.length !== 1) fail('Usage: create-admin <email>');

const problems: string[] = [];
let origin = '';
try {
	const url = new URL(process.env.ORIGIN ?? '');
	if (!['http:', 'https:'].includes(url.protocol)) throw new Error();
	origin = url.origin;
} catch {
	problems.push(
		process.env.ORIGIN
			? 'ORIGIN must be the app’s public http(s) URL, such as https://as.example.org'
			: 'ORIGIN is not set; set it to the app’s public URL, such as https://as.example.org'
	);
}
let databaseUrl = '';
try {
	databaseUrl = requireDatabaseUrl();
} catch (error) {
	problems.push((error as Error).message);
}
if (problems.length > 0) fail(problems.join('\n'));

const { client, db } = connect(databaseUrl, { max: 1 });
try {
	const outcome = await createFirstAdmin(db, args[0], new Date());
	switch (outcome.kind) {
		case 'created':
		case 'reissued': {
			console.log(`${origin}/setup/${outcome.token}`);
			const done =
				outcome.kind === 'created'
					? `Created ${outcome.email} as the first admin.`
					: `Issued a new link for the admin ${outcome.email}; any earlier link no longer works.`;
			console.error(`${done} The link works once, until ${outcome.expiresAt.toISOString()}.`);
			break;
		}
		case 'refused': {
			const why = {
				'not-an-email': `Refused: ${outcome.email || 'the argument'} is not an email address.`,
				'not-an-admin': `Refused: ${outcome.email} is a viewer. An admin changes roles on the Users page.`,
				'admin-exists': `Refused: an admin already exists and ${outcome.email} is not one. An admin adds users on the Users page.`
			}[outcome.reason];
			console.error(why);
			process.exitCode = 1;
		}
	}
} catch (cause) {
	console.error('Failed:', (cause as Error).message);
	process.exitCode = 1;
} finally {
	await client.end();
}

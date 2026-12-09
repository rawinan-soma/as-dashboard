/**
 * `pnpm admin:create <email>`, or `node src/lib/server/db/cli/create-admin.ts <email>` inside the
 * app container: the operator's way in on a fresh install (FR-09, TD-09). It prints the setup link
 * on stdout and nothing else there; every other line goes to stderr and never holds the link
 * (OQ-07). Exit codes: 0 link printed, 1 refused or failed, 2 called wrongly.
 */
import { createFirstAdmin } from '../../first-admin.ts';
import { requireOrigin, setupLinkUrl } from '../../setup-link.ts';
import { connect, requireDatabaseUrl } from '../client.ts';

function calledWrongly(message: string): never {
	console.error(message);
	process.exit(2);
}

const args = process.argv.slice(2);
if (args.length !== 1) calledWrongly('Usage: create-admin <email>');

const problems: string[] = [];
const required = (read: () => string) => {
	try {
		return read();
	} catch (error) {
		problems.push((error as Error).message);
		return '';
	}
};
const origin = required(requireOrigin);
const databaseUrl = required(requireDatabaseUrl);
if (problems.length > 0) calledWrongly(problems.join('\n'));

const { client, db } = connect(databaseUrl, { max: 1 });
try {
	const outcome = await createFirstAdmin(db, args[0], new Date());
	const until = (expiresAt: Date) => `The link works once, until ${expiresAt.toISOString()}.`;
	switch (outcome.kind) {
		case 'created':
			console.log(setupLinkUrl(origin, outcome.token));
			console.error(`Created ${outcome.email} as the first admin. ${until(outcome.expiresAt)}`);
			break;
		case 'reissued':
			console.log(setupLinkUrl(origin, outcome.token));
			console.error(
				`Issued a new link for the admin ${outcome.email}; any earlier link no longer works. ${until(outcome.expiresAt)}`
			);
			break;
		case 'refused':
			console.error(
				{
					'not-an-email': `Refused: ${outcome.email || 'the argument'} is not an email address.`,
					viewer: `Refused: ${outcome.email} is a viewer. An admin changes roles on the Users page.`,
					'admin-exists': `Refused: an admin already exists and ${outcome.email} is not one. An admin adds users on the Users page.`
				}[outcome.reason]
			);
			process.exitCode = 1;
	}
} catch (cause) {
	console.error('Failed:', (cause as Error).message);
	process.exitCode = 1;
} finally {
	await client.end();
}

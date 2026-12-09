import { verify } from '@node-rs/argon2';
import { beforeEach, describe, expect, it } from 'vitest';
import {
	addUser,
	changeRole,
	issueLink,
	linkHolder,
	removeUser,
	useLink,
	userRows
} from './user-store';
import { useTestDatabase } from './db/test-database';

const database = useTestDatabase();

const ME = 'admin@dev.local';
const OTHER_ADMIN = 'kanokwan.s@ssj-cr.example';
const EMAIL = 'malee.r@sso-test.example';
const PASSWORD = 'kp4-ralu-9xw';
const NOW = new Date('2026-03-01T02:00:00.000Z');
const HOURS_72 = 72 * 60 * 60 * 1000;
const at = (ms: number) => new Date(NOW.getTime() + ms);

async function newLink(now = NOW): Promise<string> {
	const result = await addUser(
		{ actor: ME, now },
		{ email: EMAIL, realName: 'มาลี', agency: 'สสอ.ทดสอบ', role: 'viewer' }
	);
	if (!result.ok) throw new Error('could not add the test user');
	return result.issued.token;
}

const row = async (email: string) => (await userRows(ME)).find((r) => r.email === email);
const idOf = async (email: string) => (await row(email))!.id;

const storedHash = (email: string) =>
	database.asOwner(
		async (sql) =>
			(await sql`SELECT password_hash FROM authorized_users WHERE email = ${email}`)[0]
				.password_hash as string | null
	);

beforeEach(() => database.seedUsers(NOW));

describe('useLink (FR-02)', () => {
	it('stores an argon2 hash of the password, uses up the link, and returns the email', async () => {
		const token = await newLink();
		expect(await useLink(token, PASSWORD, NOW)).toBe(EMAIL);
		const hash = await storedHash(EMAIL);
		expect(hash).toMatch(/^\$argon2id\$/);
		expect(await verify(hash!, PASSWORD)).toBe(true);
		expect(await row(EMAIL)).toMatchObject({ hasPassword: true, linkExpiresAt: null });
		expect(await linkHolder(token, NOW)).toBeNull();
	});

	it('works only once, and a second use keeps the first password', async () => {
		const token = await newLink();
		await useLink(token, PASSWORD, NOW);
		const first = await storedHash(EMAIL);
		expect(await useLink(token, 'another-password-1', NOW)).toBeNull();
		expect(await storedHash(EMAIL)).toBe(first);
	});

	it('works just under 72 hours after it was issued, and not at 72 hours', async () => {
		const early = await newLink();
		expect(await linkHolder(early, at(HOURS_72 - 1000))).toBe(EMAIL);
		expect(await useLink(early, PASSWORD, at(HOURS_72))).toBeNull();
		expect(await row(EMAIL)).toMatchObject({ hasPassword: false });
		expect(await useLink(early, PASSWORD, at(HOURS_72 - 1000))).toBe(EMAIL);
	});

	it('refuses a replaced link and an unknown one, and changes nothing', async () => {
		const replaced = await newLink();
		const issued = await issueLink({ actor: ME, now: NOW }, await idOf(EMAIL));
		if (!issued.ok) throw new Error('could not issue a new link');
		expect(await useLink(replaced, PASSWORD, NOW)).toBeNull();
		expect(await useLink('not-a-token', PASSWORD, NOW)).toBeNull();
		expect(await storedHash(EMAIL)).toBeNull();
		expect(await linkHolder(issued.issued.token, NOW)).toBe(EMAIL);
	});
});

describe('issueLink (FR-06, OQ-42)', () => {
	it('deletes every expired link of anyone, and keeps the ones still working', async () => {
		// The seed gives prasert a link from 20 hours ago and wilaiwan one from 90 hours ago.
		await issueLink({ actor: ME, now: NOW }, await idOf('anucha.p@sso-wcr.example'));
		expect(await row('wilaiwan.k@rpst-dk.example')).toMatchObject({ linkExpiresAt: null });
		expect((await row('prasert.j@sso-wc.example'))!.linkExpiresAt).not.toBeNull();
	});
});

describe('stored secrets (NFR-01)', () => {
	it('keeps no token or password in any column of the two tables', async () => {
		const token = await newLink();
		await useLink(token, PASSWORD, NOW);
		const second = await issueLink({ actor: ME, now: NOW }, await idOf(EMAIL));
		if (!second.ok) throw new Error('could not issue a new link');
		const stored = await database.asOwner(async (sql) =>
			JSON.stringify([
				await sql`SELECT * FROM authorized_users`,
				await sql`SELECT * FROM password_setup_links`
			])
		);
		for (const secret of [token, second.issued.token, PASSWORD]) {
			expect(stored).not.toContain(secret);
		}
		expect(stored).toContain(EMAIL);
	});
});

describe('the last admin under concurrent changes (FR-07, FR-08)', () => {
	/**
	 * Both changes stop at their audit insert, so each has made its own check before either commits.
	 * Without the admin row locks, both checks would see two admins and both changes would pass.
	 */
	it('refuses exactly one of two admins removing or demoting each other at once', async () => {
		for (const [first, second] of [
			[
				() => removeUser({ actor: ME, now: NOW }, 2),
				() => changeRole({ actor: OTHER_ADMIN, now: NOW }, 1, 'viewer')
			],
			[
				() => removeUser({ actor: OTHER_ADMIN, now: NOW }, 1),
				() => removeUser({ actor: ME, now: NOW }, 2)
			],
			[
				() => changeRole({ actor: OTHER_ADMIN, now: NOW }, 1, 'viewer'),
				() => changeRole({ actor: ME, now: NOW }, 2, 'viewer')
			]
		]) {
			await database.seedUsers(NOW);
			const hold = await database.holdAuditInserts();
			const results = [first()];
			await hold.waitForBlocked(1);
			results.push(second());
			await hold.waitForBlocked(2);
			await hold.release();
			const outcomes = await Promise.all(results);
			expect(outcomes.map((r) => r.ok)).toEqual([true, false]);
			expect(outcomes[1]).toMatchObject({ message: expect.stringContaining('อย่างน้อยหนึ่งคน') });
			expect((await userRows(ME)).filter((r) => r.role === 'admin')).toHaveLength(1);
		}
	});
});

/**
 * Made-up data (NFR-06) for the dev seed and the tests: the district as sample-data rows, and the
 * authorized users: the dev identity `admin@dev.local` and nine people on the reserved `.example`
 * domain. Neither writes an import or an audit entry,
 * so every kind still reads as never imported and the audit log stays empty.
 */
import { randomBytes } from 'node:crypto';
import { hash } from '@node-rs/argon2';
import type { SampleMedium, UserRole } from '../../domain/model.ts';
import * as fixture from '../fixtures/district.ts';
import type { Dataset } from '../rows.ts';
import { newSetupLink } from '../setup-link.ts';
import type { Executor } from './client.ts';
import { replaceDataset } from './sample-data.ts';
import { authorizedUsers, passwordSetupLinks } from './schema.ts';

const medium = (m: SampleMedium) => ({
	places: fixture.samplingSites.filter((row) => row.medium === m),
	results: fixture.environmentalSamples.filter((row) => row.medium === m)
});

export const district: Dataset = {
	village: { places: fixture.villages, results: fixture.villageScreenings },
	water: medium('water'),
	water_supply: medium('water_supply'),
	drinking_water: medium('drinking_water'),
	aquatic_animal: medium('aquatic_animal'),
	sediment: medium('sediment'),
	agricultural_produce: medium('agricultural_produce')
};

/** Replaces the four sample-data tables with the district, in one transaction. */
export async function seedDistrict(ex: Executor): Promise<void> {
	await ex.transaction((tx) => replaceDataset(tx, district));
}

interface SeedUser {
	email: string;
	realName: string | null;
	agency: string | null;
	role: UserRole;
	hasPassword: boolean;
	/** How long before the seed's `now` the user's one link was issued, or null for no link. */
	linkIssuedHoursAgo: number | null;
}

const person = (
	email: string,
	realName: string | null,
	agency: string | null,
	role: UserRole,
	hasPassword: boolean,
	linkIssuedHoursAgo: number | null = null
): SeedUser => ({ email, realName, agency, role, hasPassword, linkIssuedHoursAgo });

/** The two seed users the verify skill and the e2e suite sign in as, with made-up passwords. */
export const SIGN_IN_EMAILS = {
	admin: 'admin@dev.local',
	viewer: 'pimchanok.s@sso-mcr.example'
} as const;

/**
 * Inserted in this order, so a fresh database gives ids 1 to 10. A link issued 90 hours ago has
 * expired; one issued 20 hours ago still works.
 */
export const madeUpUsers: readonly SeedUser[] = [
	// Created by the server command from an email alone (FR-09, OQ-38).
	person(SIGN_IN_EMAILS.admin, null, null, 'admin', true),
	person('kanokwan.s@ssj-cr.example', 'กนกวรรณ ศรีสุข', 'สสจ.เชียงราย', 'admin', true),
	person('prasert.j@sso-wc.example', 'ประเสริฐ ใจดี', 'สสอ.เวียงชัย', 'viewer', false, 20),
	person('wilaiwan.k@rpst-dk.example', 'วิไลวรรณ คำแสน', 'รพ.สต.บ้านดอนแก้ว', 'viewer', false, 90),
	person('thanaphon.m@sso-mcr.example', 'ธนพล มูลเมือง', 'สสอ.เมืองเชียงราย', 'viewer', false),
	person('supaporn.i@rpst-st.example', 'สุภาพร อินทร์แก้ว', 'รพ.สต.บ้านสันทราย', 'viewer', true, 2),
	person('anucha.p@sso-wcr.example', 'อนุชา ปัญญาดี', 'สสอ.เวียงเชียงรุ้ง', 'viewer', true),
	person('nongluck.t@rpst-rk.example', 'นงลักษณ์ ทองดี', 'รพ.สต.บ้านริมกก', 'viewer', true),
	person('sakchai.w@ssj-cr.example', 'ศักดิ์ชัย วงศ์ใหญ่', 'สสจ.เชียงราย', 'viewer', true),
	person(SIGN_IN_EMAILS.viewer, 'พิมพ์ชนก แสงทอง', 'สสอ.เมืองเชียงราย', 'viewer', true)
];

const HOUR = 60 * 60 * 1000;

/**
 * A seeded password is a random one nobody knows: the user counts as having a password, and no
 * made-up password exists that could sign in anywhere. Hashed once per process, because the tests
 * seed before every test.
 */
let passwordHashes: Promise<(string | null)[]> | undefined;

/** Replaces every user and link with `madeUpUsers`, in one transaction; links are timed from `now`. */
export async function seedUsers(ex: Executor, now: Date): Promise<void> {
	passwordHashes ??= Promise.all(
		madeUpUsers.map((user) =>
			user.hasPassword ? hash(randomBytes(24).toString('base64url')) : null
		)
	);
	const hashes = await passwordHashes;
	await ex.transaction(async (tx) => {
		await tx.delete(authorizedUsers);
		for (const [i, user] of madeUpUsers.entries()) {
			const [{ id }] = await tx
				.insert(authorizedUsers)
				.values({
					email: user.email,
					realName: user.realName,
					agency: user.agency,
					role: user.role,
					passwordHash: hashes[i]
				})
				.returning({ id: authorizedUsers.id });
			if (user.linkIssuedHoursAgo === null) continue;
			const { tokenHash, expiresAt } = newSetupLink(
				new Date(now.getTime() - user.linkIssuedHoursAgo * HOUR)
			);
			await tx.insert(passwordSetupLinks).values({ tokenHash, userId: id, expiresAt });
		}
	});
}

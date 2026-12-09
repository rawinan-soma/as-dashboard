/**
 * Authorized users until the database exists. Like the data store, every change builds a whole new
 * state and swaps one reference. A link token is kept only as its SHA-256 hash (NFR-01, TD-06), so
 * the token a function returns is the one chance to show it.
 */
import { createHash, randomBytes } from 'node:crypto';
import type { UserRole } from '$lib/domain/model';
import type { NewUser, NewUserField, UserRow } from '$lib/users/contract';

const LINK_LIFETIME_MS = 72 * 60 * 60 * 1000;

interface SetupLink {
	tokenHash: string;
	expiresAt: Date;
}

interface StoredUser {
	id: number;
	/** Trimmed and lower-cased, so uniqueness ignores letter case (OQ-20, Backend Schema). */
	email: string;
	realName: string;
	agency: string;
	role: UserRole;
	hasPassword: boolean;
	/** One link per user: a new one replaces it (FR-06). */
	link: SetupLink | null;
}

interface State {
	users: readonly StoredUser[];
	nextId: number;
}

/** Who acts and when. The actor is the signed-in admin's email. */
export interface Context {
	actor: string;
	now: Date;
}

export interface IssuedToken {
	email: string;
	token: string;
	expiresAt: Date;
}

export type Refusal = { ok: false; message: string };
type Result<T = object> = ({ ok: true } & T) | Refusal;

const sameEmail = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

function createLink(now: Date): { token: string; link: SetupLink } {
	const token = randomBytes(32).toString('base64url');
	return {
		token,
		link: { tokenHash: hashToken(token), expiresAt: new Date(now.getTime() + LINK_LIFETIME_MS) }
	};
}

const HOUR = 60 * 60 * 1000;

/** Made-up people and agencies (NFR-06); emails sit on the reserved `.example` domain. */
function initialState(now: Date): State {
	const linkIssued = (hoursAgo: number) =>
		createLink(new Date(now.getTime() - hoursAgo * HOUR)).link;
	const person = (
		email: string,
		realName: string,
		agency: string,
		role: UserRole,
		hasPassword: boolean,
		link: SetupLink | null = null
	) => ({ email, realName, agency, role, hasPassword, link });
	const users = [
		// Created by the server command from an email alone (FR-09, OQ-38).
		person('admin@dev.local', '', '', 'admin', true),
		person('kanokwan.s@ssj-cr.example', 'กนกวรรณ ศรีสุข', 'สสจ.เชียงราย', 'admin', true),
		person(
			'prasert.j@sso-wc.example',
			'ประเสริฐ ใจดี',
			'สสอ.เวียงชัย',
			'viewer',
			false,
			linkIssued(20)
		),
		person(
			'wilaiwan.k@rpst-dk.example',
			'วิไลวรรณ คำแสน',
			'รพ.สต.บ้านดอนแก้ว',
			'viewer',
			false,
			linkIssued(90)
		),
		person('thanaphon.m@sso-mcr.example', 'ธนพล มูลเมือง', 'สสอ.เมืองเชียงราย', 'viewer', false),
		person(
			'supaporn.i@rpst-st.example',
			'สุภาพร อินทร์แก้ว',
			'รพ.สต.บ้านสันทราย',
			'viewer',
			true,
			linkIssued(2)
		),
		person('anucha.p@sso-wcr.example', 'อนุชา ปัญญาดี', 'สสอ.เวียงเชียงรุ้ง', 'viewer', true),
		person('nongluck.t@rpst-rk.example', 'นงลักษณ์ ทองดี', 'รพ.สต.บ้านริมกก', 'viewer', true),
		person('sakchai.w@ssj-cr.example', 'ศักดิ์ชัย วงศ์ใหญ่', 'สสจ.เชียงราย', 'viewer', true),
		person('pimchanok.s@sso-mcr.example', 'พิมพ์ชนก แสงทอง', 'สสอ.เมืองเชียงราย', 'viewer', true)
	];
	return { users: users.map((user, i) => ({ id: i + 1, ...user })), nextId: users.length + 1 };
}

let state: State = initialState(new Date());

/** Admins first, then by email (SC-05). */
export function userRows(actor: string): UserRow[] {
	return state.users
		.map(({ link, ...user }) => ({
			...user,
			linkExpiresAt: link?.expiresAt.toISOString() ?? null,
			isSelf: sameEmail(user.email, actor)
		}))
		.sort(
			(a, b) =>
				Number(b.role === 'admin') - Number(a.role === 'admin') ||
				a.email.toLowerCase().localeCompare(b.email.toLowerCase())
		);
}

function usableLinkHolder(token: string, now: Date): StoredUser | null {
	const tokenHash = hashToken(token);
	const user = state.users.find((u) => u.link?.tokenHash === tokenHash);
	return user && user.link!.expiresAt > now ? user : null;
}

/** The user a usable link belongs to, or null for a link that was replaced, used or expired. */
export function linkHolder(token: string, now: Date): string | null {
	return usableLinkHolder(token, now)?.email ?? null;
}

/** FR-02: uses up a usable link and marks the password set. Returns the email, or null and changes nothing. */
export function useLink(token: string, now: Date): string | null {
	const user = usableLinkHolder(token, now);
	if (!user) return null;
	replaceUser(user.id, (u) => ({ ...u, hasPassword: true, link: null }));
	return user.email;
}

function replaceUser(id: number, change: (user: StoredUser) => StoredUser | null): void {
	state = {
		...state,
		users: state.users.flatMap((user) => {
			if (user.id !== id) return [user];
			const next = change(user);
			return next ? [next] : [];
		})
	};
}

const NOT_FOUND: Refusal = { ok: false, message: 'ไม่พบผู้ใช้นี้แล้ว อาจมีผู้ดูแลคนอื่นลบไปก่อน' };

const findUser = (id: number) => state.users.find((user) => user.id === id);

const isLastAdmin = (user: StoredUser) =>
	user.role === 'admin' && state.users.filter((u) => u.role === 'admin').length === 1;

/** FR-05: the new user starts with no password and one link. */
export function addUser(
	{ now }: Context,
	input: NewUser
):
	| { ok: true; issued: IssuedToken }
	| { ok: false; fieldErrors: Partial<Record<NewUserField, string>> } {
	const values = {
		email: input.email.trim().toLowerCase(),
		realName: input.realName.trim(),
		agency: input.agency.trim()
	};
	const fieldErrors: Partial<Record<NewUserField, string>> = {};
	if (values.email === '') fieldErrors.email = 'กรอกอีเมล';
	else if (!values.email.includes('@')) fieldErrors.email = 'อีเมลต้องมี @';
	else if (state.users.some((u) => sameEmail(u.email, values.email))) {
		fieldErrors.email = 'อีเมลนี้เป็นผู้ใช้อยู่แล้ว';
	}
	if (values.realName === '') fieldErrors.realName = 'กรอกชื่อ-นามสกุล';
	if (values.agency === '') fieldErrors.agency = 'กรอกหน่วยงาน';
	if (Object.keys(fieldErrors).length > 0) return { ok: false, fieldErrors };

	const { token, link } = createLink(now);
	const user: StoredUser = {
		id: state.nextId,
		...values,
		role: input.role,
		hasPassword: false,
		link
	};
	state = { users: [...state.users, user], nextId: state.nextId + 1 };
	return { ok: true, issued: { email: user.email, token, expiresAt: link.expiresAt } };
}

/** FR-06: the new link replaces any earlier one; a set password keeps working until it is used. */
export function issueLink({ now }: Context, userId: number): Result<{ issued: IssuedToken }> {
	const user = findUser(userId);
	if (!user) return NOT_FOUND;
	const { token, link } = createLink(now);
	replaceUser(userId, (u) => ({ ...u, link }));
	return { ok: true, issued: { email: user.email, token, expiresAt: link.expiresAt } };
}

/** FR-07: the user goes with their link. Sessions do not exist yet. */
export function removeUser({ actor }: Context, userId: number): Result {
	const user = findUser(userId);
	if (!user) return NOT_FOUND;
	if (sameEmail(user.email, actor)) {
		return { ok: false, message: 'ลบบัญชีของตัวเองไม่ได้ ผู้ดูแลคนอื่นต้องลบให้' };
	}
	if (isLastAdmin(user)) {
		return { ok: false, message: 'ลบไม่ได้ ระบบต้องมีผู้ดูแลอย่างน้อยหนึ่งคน' };
	}
	replaceUser(userId, () => null);
	return { ok: true };
}

/** FR-08. Choosing the role the user already has changes nothing and succeeds. */
export function changeRole({ actor }: Context, userId: number, role: UserRole): Result {
	const user = findUser(userId);
	if (!user) return NOT_FOUND;
	if (sameEmail(user.email, actor)) {
		return { ok: false, message: 'เปลี่ยนบทบาทของตัวเองไม่ได้ ผู้ดูแลคนอื่นต้องเปลี่ยนให้' };
	}
	if (role === 'viewer' && isLastAdmin(user)) {
		return { ok: false, message: 'เปลี่ยนเป็นผู้ดูไม่ได้ ระบบต้องมีผู้ดูแลอย่างน้อยหนึ่งคน' };
	}
	replaceUser(userId, (u) => ({ ...u, role }));
	return { ok: true };
}

/** FR-26: any user, the admin's own row included. */
export function editUser(
	_: Context,
	userId: number,
	input: { realName: string; agency: string }
): Result {
	const realName = input.realName.trim();
	const agency = input.agency.trim();
	if (!findUser(userId)) return NOT_FOUND;
	if (realName === '' || agency === '') {
		return { ok: false, message: 'กรอกทั้งชื่อ-นามสกุลและหน่วยงาน' };
	}
	replaceUser(userId, (u) => ({ ...u, realName, agency }));
	return { ok: true };
}

/** Test-only: back to the seed users, with seed links timed from `now`. */
export function resetUsers(now = new Date()): void {
	state = initialState(now);
}

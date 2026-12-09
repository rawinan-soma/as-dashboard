import { error, fail } from '@sveltejs/kit';
import type { UserRole } from '$lib/domain/model';
import {
	addUser,
	changeRole,
	editUser,
	issueLink,
	removeUser,
	userRows,
	type Context,
	type IssuedToken
} from '$lib/server/user-store';
import { signedIn } from '$lib/server/session-guard';
import {
	USER_ROLES,
	type IssuedLink,
	type RowAction,
	type UsersOutcome
} from '$lib/users/contract';
import type { Actions, PageServerLoad } from './$types';

export const load = (async ({ locals }) => ({
	users: await userRows(signedIn(locals).email)
})) satisfies PageServerLoad;

function text(form: FormData, name: string): string {
	const value = form.get(name);
	return typeof value === 'string' ? value : '';
}

function role(form: FormData): UserRole {
	const value = USER_ROLES.find((r) => r === text(form, 'role'));
	if (!value) error(400, 'บทบาทไม่ถูกต้อง');
	return value;
}

function userId(form: FormData): number {
	const id = Number(text(form, 'userId'));
	if (!Number.isSafeInteger(id) || id < 1) error(400, 'ไม่ได้ระบุผู้ใช้');
	return id;
}

const context = (locals: App.Locals): Context => ({
	actor: signedIn(locals).email,
	now: new Date()
});

const linkFor = (origin: string, issued: IssuedToken): IssuedLink => ({
	email: issued.email,
	url: `${origin}/setup/${issued.token}`,
	expiresAt: issued.expiresAt.toISOString()
});

const refused = (action: RowAction, id: number, message: string) =>
	fail(400, { action, status: 'refused', userId: id, message } satisfies UsersOutcome);

export const actions = {
	add: async ({ request, locals, url }) => {
		const form = await request.formData();
		const values = {
			email: text(form, 'email'),
			realName: text(form, 'realName'),
			agency: text(form, 'agency'),
			role: role(form)
		};
		const result = await addUser(context(locals), values);
		if (!result.ok) {
			return fail(400, {
				action: 'add',
				status: 'refused',
				values,
				fieldErrors: result.fieldErrors
			} satisfies UsersOutcome);
		}
		return {
			action: 'add',
			status: 'done',
			link: linkFor(url.origin, result.issued)
		} satisfies UsersOutcome;
	},

	link: async ({ request, locals, url }) => {
		const id = userId(await request.formData());
		const result = await issueLink(context(locals), id);
		if (!result.ok) return refused('link', id, result.message);
		return {
			action: 'link',
			status: 'done',
			userId: id,
			link: linkFor(url.origin, result.issued)
		} satisfies UsersOutcome;
	},

	remove: async ({ request, locals }) => {
		const id = userId(await request.formData());
		const result = await removeUser(context(locals), id);
		if (!result.ok) return refused('remove', id, result.message);
		return { action: 'remove', status: 'done', userId: id } satisfies UsersOutcome;
	},

	role: async ({ request, locals }) => {
		const form = await request.formData();
		const id = userId(form);
		const result = await changeRole(context(locals), id, role(form));
		if (!result.ok) return refused('role', id, result.message);
		return { action: 'role', status: 'done', userId: id } satisfies UsersOutcome;
	},

	edit: async ({ request, locals }) => {
		const form = await request.formData();
		const id = userId(form);
		const result = await editUser(context(locals), id, {
			realName: text(form, 'realName'),
			agency: text(form, 'agency')
		});
		if (!result.ok) return refused('edit', id, result.message);
		return { action: 'edit', status: 'done', userId: id } satisfies UsersOutcome;
	}
} satisfies Actions;

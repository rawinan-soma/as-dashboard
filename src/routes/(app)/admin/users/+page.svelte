<script lang="ts">
	import { enhance } from '$app/forms';
	import type { SubmitFunction } from '@sveltejs/kit';
	import type { Attachment } from 'svelte/attachments';
	import { Check, CircleAlert, KeyRound, LoaderCircle, Pencil, Trash2, UserPlus, X } from 'lucide';
	import Icon from '$lib/components/Icon.svelte';
	import ConfirmDialog from '$lib/components/users/ConfirmDialog.svelte';
	import LinkDialog from '$lib/components/users/LinkDialog.svelte';
	import RowMenu from '$lib/components/users/RowMenu.svelte';
	import type { UserRole } from '$lib/domain/model';
	import { accessLabel } from '$lib/users/access';
	import {
		ROLE_LABEL,
		USER_ROLES,
		type IssuedLink,
		type NewUserField,
		type RowAction,
		type RowRefusal,
		type UserRow,
		type UsersOutcome
	} from '$lib/users/contract';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	type AddRefusal = Extract<UsersOutcome, { action: 'add'; status: 'refused' }>;
	type Pending = { action: 'add' } | { action: RowAction; userId: number };
	type Confirm =
		| { kind: 'remove'; user: UserRow }
		| { kind: 'role'; user: UserRow; role: UserRole; select: HTMLSelectElement };

	const OWN_ROW_HINT = { role: 'ผู้ดูแลคนอื่นต้องเปลี่ยนให้', remove: 'ผู้ดูแลคนอื่นต้องลบให้' };
	const UNREACHABLE = 'ติดต่อระบบไม่ได้ ไม่มีอะไรเปลี่ยน ลองอีกครั้ง';

	let now = $state(new Date());
	let adding = $state(false);
	let addRefusal = $state<AddRefusal | null>(null);
	// A field typed in since the refusal drops its red border; its message stays until the next submit.
	let addEdited = $state<Partial<Record<string, boolean>>>({});
	let addError = $state<string | null>(null);
	let editing = $state<{ userId: number; realName: string; agency: string } | null>(null);
	let confirm = $state<Confirm | null>(null);
	let shownLink = $state<IssuedLink | null>(null);
	let rowRefusal = $state<RowRefusal | null>(null);
	let pending = $state<Pending | null>(null);

	const admins = $derived(data.users.filter((u) => u.role === 'admin').length);

	$effect(() => {
		const timer = setInterval(() => (now = new Date()), 30_000);
		return () => clearInterval(timer);
	});

	const nameOf = (user: UserRow) => user.realName || user.email;

	const isPending = (action: RowAction, userId: number) =>
		pending !== null &&
		pending.action === action &&
		'userId' in pending &&
		pending.userId === userId;

	const focusOnMount: Attachment<HTMLElement> = (element) => element.focus();

	function revertRole() {
		if (confirm?.kind === 'role') confirm.select.value = confirm.user.role;
	}

	function settle(outcome: UsersOutcome) {
		if (outcome.status === 'refused') {
			if (outcome.action === 'add') {
				addRefusal = outcome;
				return;
			}
			revertRole();
			confirm = null;
			rowRefusal = outcome;
			return;
		}
		switch (outcome.action) {
			case 'add':
				adding = false;
				addRefusal = null;
				shownLink = outcome.link;
				break;
			case 'link':
				shownLink = outcome.link;
				break;
			case 'edit':
				editing = null;
				break;
			case 'remove':
			case 'role':
				confirm = null;
				break;
		}
	}

	function submitter(key: Pending): SubmitFunction {
		return () => {
			pending = key;
			rowRefusal = null;
			addError = null;
			return async ({ result, update }) => {
				if (result.type === 'success' || result.type === 'failure') {
					const outcome = result.data as UsersOutcome;
					// Settle after the reload, so a saved row never flashes its old values.
					if (result.type === 'success') await update({ reset: outcome.action === 'add' });
					settle(outcome);
				} else if (result.type === 'error') {
					if (key.action === 'add') {
						addError = UNREACHABLE;
					} else {
						revertRole();
						confirm = null;
						rowRefusal = {
							action: key.action,
							status: 'refused',
							userId: key.userId,
							message: UNREACHABLE
						};
					}
				} else {
					await update();
				}
				pending = null;
			};
		};
	}

	function showAdd(open: boolean) {
		adding = open;
		addRefusal = null;
		addError = null;
	}

	function startEdit(user: UserRow) {
		rowRefusal = null;
		editing = { userId: user.id, realName: user.realName, agency: user.agency };
	}

	const fieldLabels: Record<NewUserField, string> = {
		email: 'อีเมล',
		realName: 'ชื่อ-นามสกุล',
		agency: 'หน่วยงาน'
	};

	const cellInput =
		'h-8 w-full min-w-0 rounded-md border border-line-strong bg-surface px-2 text-sm focus-visible:border-accent';
	const iconButton =
		'inline-flex size-8 items-center justify-center rounded-md text-ink-subtle transition-colors duration-(--duration-state) hover:bg-panel hover:text-ink';
</script>

<svelte:head>
	<title>ผู้ใช้ · Dashboard แผนที่สารหนู</title>
</svelte:head>

<div class="mx-auto max-w-[1040px] px-8 pt-8 pb-16">
	<header class="flex items-start justify-between gap-6">
		<div>
			<h1 class="text-xl font-semibold tracking-[-0.005em] text-balance">ผู้ใช้</h1>
			<p class="mt-1 max-w-[72ch] text-sm text-ink-muted">
				สิทธิ์เข้าใช้อยู่จนกว่าผู้ดูแลจะลบออก ลิงก์ตั้งรหัสผ่านต้องส่งให้เจ้าตัวเองนอกระบบ ระบบไม่ส่งอีเมล
			</p>
		</div>
		<button
			type="button"
			aria-expanded={adding}
			aria-controls="add-user"
			class="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-accent px-3.5 py-2 text-sm font-medium text-white transition-colors duration-(--duration-state) hover:bg-accent-strong"
			onclick={() => (adding ? document.getElementById('add-email')?.focus() : showAdd(true))}
		>
			<Icon icon={UserPlus} size={16} />
			เพิ่มผู้ใช้
		</button>
	</header>

	{#if adding}
		{@const values = addRefusal?.values}
		<section
			id="add-user"
			class="mt-6 rounded-[10px] border border-line"
			aria-labelledby="add-heading"
		>
			<form
				method="POST"
				action="?/add"
				novalidate
				use:enhance={submitter({ action: 'add' })}
				onsubmit={() => (addEdited = {})}
			>
				<div class="px-4 pt-3.5 pb-4">
					<h2 id="add-heading" class="text-sm font-semibold">เพิ่มผู้ใช้</h2>
					<p class="mt-0.5 text-sm text-ink-muted">
						ใช้อีเมลที่ได้จากเจ้าตัวหรือหัวหน้าโดยตรง เพิ่มแล้วระบบสร้างลิงก์ตั้งรหัสผ่านให้ทันที
					</p>
					<div class="mt-3.5 grid grid-cols-2 gap-x-4 gap-y-3">
						{#each ['email', 'realName', 'agency'] as const as field (field)}
							{@const problem = addRefusal?.fieldErrors[field]}
							<div class={field === 'email' ? 'col-span-2 sm:col-span-1' : ''}>
								<label for="add-{field}" class="text-xs text-ink-muted">{fieldLabels[field]}</label>
								<input
									id="add-{field}"
									name={field}
									type={field === 'email' ? 'email' : 'text'}
									autocomplete="off"
									value={values?.[field] ?? ''}
									aria-invalid={problem && !addEdited[field] ? 'true' : undefined}
									oninput={() => (addEdited[field] = true)}
									aria-describedby={problem ? `add-${field}-problem` : undefined}
									class="mt-1 h-9 w-full rounded-md border border-line-strong bg-surface px-3 text-sm focus-visible:border-accent aria-[invalid=true]:border-error"
									{@attach field === 'email' ? focusOnMount : undefined}
								/>
								{#if problem}
									<p
										id="add-{field}-problem"
										class="mt-1 flex items-center gap-1.5 text-sm text-error"
									>
										<Icon icon={CircleAlert} size={14} class="shrink-0" />
										{problem}
									</p>
								{/if}
							</div>
						{/each}
						<div>
							<label for="add-role" class="text-xs text-ink-muted">บทบาท</label>
							<select
								id="add-role"
								name="role"
								value={values?.role ?? 'viewer'}
								class="mt-1 h-9 w-full rounded-md border border-line-strong bg-surface px-2.5 text-sm focus-visible:border-accent"
							>
								{#each USER_ROLES as role (role)}
									<option value={role}>{ROLE_LABEL[role]}</option>
								{/each}
							</select>
						</div>
					</div>
				</div>
				<div class="flex items-center gap-2 border-t border-line bg-panel/60 px-4 py-2.5">
					<button
						type="submit"
						disabled={pending?.action === 'add'}
						class="inline-flex items-center gap-1.5 rounded-md bg-accent px-3.5 py-1.5 text-sm font-medium text-white transition-colors duration-(--duration-state) hover:bg-accent-strong disabled:cursor-progress"
					>
						{#if pending?.action === 'add'}
							<Icon icon={LoaderCircle} size={15} class="animate-spin" />
						{/if}
						เพิ่มและออกลิงก์
					</button>
					<button
						type="button"
						class="rounded-md px-3 py-1.5 text-sm font-medium text-ink-muted transition-colors duration-(--duration-state) hover:bg-panel hover:text-ink"
						onclick={() => showAdd(false)}
					>
						ยกเลิก
					</button>
					{#if addError}
						<p class="ml-2 flex items-center gap-1.5 text-sm text-error" role="status">
							<Icon icon={CircleAlert} size={14} class="shrink-0" />
							{addError}
						</p>
					{/if}
				</div>
			</form>
		</section>
	{/if}

	<section class="mt-7" aria-labelledby="list-heading">
		<h2 id="list-heading" class="tabular text-sm font-semibold">
			ผู้ใช้ {data.users.length} คน
			<span class="font-normal text-ink-subtle">· ผู้ดูแล {admins} คน</span>
		</h2>
		<div class="mt-2 overflow-hidden rounded-[10px] border border-line">
			<table class="w-full table-fixed text-[13px]">
				<colgroup>
					<col />
					<col class="w-[9rem]" />
					<col class="w-[9.5rem]" />
					<col class="w-[5.5rem]" />
					<col class="w-[14rem]" />
					<col class="w-[4.75rem]" />
				</colgroup>
				<thead class="bg-panel text-left text-xs text-ink-muted">
					<tr>
						<th scope="col" class="py-2 pr-3 pl-4 font-medium">อีเมล</th>
						<th scope="col" class="px-3 py-2 font-medium">ชื่อ-นามสกุล</th>
						<th scope="col" class="px-3 py-2 font-medium">หน่วยงาน</th>
						<th scope="col" class="px-3 py-2 font-medium">บทบาท</th>
						<th scope="col" class="px-3 py-2 font-medium">สถานะการเข้าใช้</th>
						<th scope="col" class="py-2 pr-3 pl-2"><span class="sr-only">การทำงาน</span></th>
					</tr>
				</thead>
				<tbody>
					{#each data.users as user (user.id)}
						{@const access = accessLabel(user, now)}
						{@const edit = editing?.userId === user.id ? editing : null}
						{@const refusal = rowRefusal?.userId === user.id ? rowRefusal : null}
						<tr class="border-t border-line align-middle {edit ? 'bg-accent-tint/40' : ''}">
							<th scope="row" class="py-2.5 pr-3 pl-4 text-left font-normal">
								<span class="[overflow-wrap:anywhere]">{user.email}</span>
								{#if user.isSelf}
									<span class="ml-1 text-xs whitespace-nowrap text-ink-subtle">(คุณ)</span>
								{/if}
							</th>
							{#if edit}
								<td class="px-2 py-1.5">
									<label class="sr-only" for="edit-name-{user.id}">ชื่อ-นามสกุล</label>
									<input
										id="edit-name-{user.id}"
										name="realName"
										form="edit-{user.id}"
										autocomplete="off"
										bind:value={edit.realName}
										class={cellInput}
										onkeydown={(e) => e.key === 'Escape' && (editing = null)}
										{@attach focusOnMount}
									/>
								</td>
								<td class="px-2 py-1.5">
									<label class="sr-only" for="edit-agency-{user.id}">หน่วยงาน</label>
									<input
										id="edit-agency-{user.id}"
										name="agency"
										form="edit-{user.id}"
										autocomplete="off"
										bind:value={edit.agency}
										class={cellInput}
										onkeydown={(e) => e.key === 'Escape' && (editing = null)}
									/>
								</td>
							{:else}
								{#each [user.realName, user.agency] as value, i (i)}
									<td class="px-3 py-2.5">
										{#if value}
											{value}
										{:else}
											<span class="text-ink-subtle">ยังไม่ได้กรอก</span>
										{/if}
									</td>
								{/each}
							{/if}
							<td class="px-2 py-1.5">
								<label class="sr-only" for="role-{user.id}">บทบาทของ {user.email}</label>
								<select
									id="role-{user.id}"
									value={user.role}
									disabled={user.isSelf}
									title={user.isSelf ? OWN_ROW_HINT.role : undefined}
									aria-describedby={user.isSelf ? 'own-row-hint' : undefined}
									class="h-8 w-full rounded-md border border-line-strong bg-surface px-1.5 text-sm transition-colors duration-(--duration-state) hover:border-accent focus-visible:border-accent disabled:border-line disabled:bg-panel disabled:text-ink-muted disabled:hover:border-line"
									onchange={(e) =>
										(confirm = {
											kind: 'role',
											user,
											role: e.currentTarget.value as UserRole,
											select: e.currentTarget
										})}
								>
									{#each USER_ROLES as role (role)}
										<option value={role}>{ROLE_LABEL[role]}</option>
									{/each}
								</select>
							</td>
							<td class="tabular px-3 py-2.5">
								<span class="block">{access.password}</span>
								{#if access.link}
									<span
										class="block {user.hasPassword ? 'text-xs text-ink-subtle' : 'text-ink-muted'}"
									>
										{access.link}
									</span>
								{/if}
							</td>
							<td class="py-1.5 pr-3 pl-2">
								{#if edit}
									<form
										id="edit-{user.id}"
										method="POST"
										action="?/edit"
										class="flex justify-end gap-0.5"
										use:enhance={submitter({ action: 'edit', userId: user.id })}
									>
										<input type="hidden" name="userId" value={user.id} />
										<button
											type="submit"
											aria-label="บันทึก"
											title="บันทึก (Enter)"
											disabled={isPending('edit', user.id)}
											class="{iconButton} text-accent-strong hover:bg-accent-tint hover:text-accent-strong disabled:cursor-progress"
										>
											<Icon
												icon={isPending('edit', user.id) ? LoaderCircle : Check}
												size={16}
												class={isPending('edit', user.id) ? 'animate-spin' : ''}
											/>
										</button>
										<button
											type="button"
											aria-label="ยกเลิก"
											title="ยกเลิก (Esc)"
											class={iconButton}
											onclick={() => (editing = null)}
										>
											<Icon icon={X} size={16} />
										</button>
									</form>
								{:else}
									<div class="flex justify-end gap-0.5">
										<button
											type="button"
											aria-label="แก้ชื่อและหน่วยงานของ {user.email}"
											title="แก้ชื่อและหน่วยงาน"
											class={iconButton}
											onclick={() => startEdit(user)}
										>
											<Icon icon={Pencil} size={15} />
										</button>
										<RowMenu label="การทำงานกับ {user.email}" busy={isPending('link', user.id)}>
											<form
												method="POST"
												action="?/link"
												use:enhance={submitter({ action: 'link', userId: user.id })}
											>
												<input type="hidden" name="userId" value={user.id} />
												<button type="submit" role="menuitem" class="menu-item">
													<Icon icon={KeyRound} size={15} class="mt-0.5 shrink-0 text-ink-subtle" />
													<span>
														ออกลิงก์ใหม่
														<span class="block text-xs text-ink-subtle">ลิงก์เก่าของคนนี้จะใช้ไม่ได้</span>
													</span>
												</button>
											</form>
											<button
												type="button"
												role="menuitem"
												aria-disabled={user.isSelf ? 'true' : undefined}
												class="menu-item"
												onclick={() => {
													if (!user.isSelf) confirm = { kind: 'remove', user };
												}}
											>
												<Icon icon={Trash2} size={15} class="mt-0.5 shrink-0 text-ink-subtle" />
												<span>
													ลบผู้ใช้
													{#if user.isSelf}
														<span class="block text-xs text-ink-subtle">{OWN_ROW_HINT.remove}</span>
													{/if}
												</span>
											</button>
										</RowMenu>
									</div>
								{/if}
							</td>
						</tr>
						{#if refusal}
							<tr class={edit ? 'bg-accent-tint/40' : ''}>
								<td colspan="6" class="px-4 pb-2.5">
									<p class="flex items-start gap-1.5 text-sm text-error" role="status">
										<Icon icon={CircleAlert} size={14} class="mt-[3px] shrink-0" />
										{refusal.message}
									</p>
								</td>
							</tr>
						{/if}
					{/each}
				</tbody>
			</table>
		</div>
		<p id="own-row-hint" class="sr-only">{OWN_ROW_HINT.role}</p>
	</section>
</div>

{#if confirm?.kind === 'remove'}
	{@const user = confirm.user}
	<ConfirmDialog
		title="ลบ {nameOf(user)} ออกจากระบบ?"
		action="?/remove"
		fields={{ userId: user.id }}
		confirmLabel="ลบผู้ใช้"
		pending={isPending('remove', user.id)}
		submit={submitter({ action: 'remove', userId: user.id })}
		onCancel={() => (confirm = null)}
	>
		<p>
			<span class="text-ink">{user.email}</span> จะเข้าระบบไม่ได้อีก เซสชันที่เปิดอยู่และลิงก์ตั้งรหัสผ่านของคนนี้ใช้ไม่ได้ทันที
			ถ้าจะให้กลับมาใช้ ต้องเพิ่มใหม่
		</p>
	</ConfirmDialog>
{:else if confirm?.kind === 'role'}
	{@const { user, role } = confirm}
	<ConfirmDialog
		title="เปลี่ยน {nameOf(user)} เป็น{ROLE_LABEL[role]}?"
		action="?/role"
		fields={{ userId: user.id, role }}
		confirmLabel="เปลี่ยนเป็น{ROLE_LABEL[role]}"
		pending={isPending('role', user.id)}
		submit={submitter({ action: 'role', userId: user.id })}
		onCancel={() => {
			revertRole();
			confirm = null;
		}}
	>
		<p>
			{role === 'admin'
				? 'ผู้ดูแลเพิ่มและลบผู้ใช้ นำเข้าข้อมูล และอ่านบันทึกการกระทำได้'
				: 'ผู้ดูดูแผนที่ได้อย่างเดียว เข้าหน้าผู้ดูแลไม่ได้'}
			มีผลตั้งแต่ <span class="text-ink">{user.email}</span> เปิดหน้าถัดไป
		</p>
	</ConfirmDialog>
{/if}

{#if shownLink}
	<LinkDialog link={shownLink} onDone={() => (shownLink = null)} />
{/if}

<style>
	.menu-item {
		display: flex;
		width: 100%;
		gap: 0.625rem;
		align-items: flex-start;
		border-radius: 6px;
		padding: 0.375rem 0.625rem;
		text-align: left;
		font-size: 0.875rem;
		transition: background-color var(--duration-state);
	}

	.menu-item:hover:not([aria-disabled='true']),
	.menu-item:focus-visible {
		background: var(--color-panel);
	}

	.menu-item:focus-visible {
		outline-offset: -2px;
	}

	.menu-item[aria-disabled='true'] {
		color: var(--color-ink-subtle);
		cursor: not-allowed;
	}
</style>

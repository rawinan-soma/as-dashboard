import { error, fail } from '@sveltejs/kit';
import { sql } from '$lib/server/db.js';
import { issueSetupLink } from '$lib/server/links.js';
import { now } from '$lib/server/clock.js';

export async function load({ locals }) {
  const users = locals.user.role === 'admin' ? await sql`select id, email, role, password_hash is not null as has_password from users order by id` : [];
  return { user: locals.user, users };
}
const adminOnly = (locals) => { if (locals.user.role !== 'admin') error(403); };

export const actions = {
  addUser: async ({ locals, request }) => {
    adminOnly(locals);
    const f = await request.formData();
    const email = String(f.get('email')).trim().toLowerCase();
    const [u] = await sql`insert into users ${sql({ email, role: f.get('role') === 'admin' ? 'admin' : 'viewer' })} returning id`;
    return { link: `/setup/${await issueSetupLink(u.id, now())}` };
  },
  issueLink: async ({ locals, request }) => {
    adminOnly(locals);
    const id = Number((await request.formData()).get('id'));
    return { link: `/setup/${await issueSetupLink(id, now())}` };
  },
  deleteUser: async ({ locals, request }) => {
    adminOnly(locals);
    const id = Number((await request.formData()).get('id'));
    // last-admin guard: serialised by locking all admin rows
    const ok = await sql.begin(async (tx) => {
      const admins = await tx`select id from users where role = 'admin' for update`;
      if (admins.length === 1 && admins[0].id === id) return false;
      await tx`delete from users where id = ${id}`; // cascades sessions + links
      return true;
    });
    return ok ? { deleted: id } : fail(409, { problem: 'ห้ามลบ admin คนสุดท้าย' });
  }
};

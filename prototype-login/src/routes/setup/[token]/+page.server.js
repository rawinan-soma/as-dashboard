import { error, fail, redirect } from '@sveltejs/kit';
import { findSetupLink, passwordProblem, useSetupLink } from '$lib/server/auth.js';

export async function load({ params }) {
  const link = await findSetupLink(params.token);
  if (!link) error(410, 'ลิงก์นี้ใช้ไม่ได้แล้ว');
  return { email: link.email };
}
export const actions = {
  default: async ({ params, request }) => {
    const pw = String((await request.formData()).get('password') ?? '');
    const problem = passwordProblem(pw);
    if (problem) return fail(400, { problem });
    if (!(await useSetupLink(params.token, pw))) return fail(410, { problem: 'ลิงก์นี้ใช้ไม่ได้แล้ว' });
    redirect(303, '/login');
  }
};

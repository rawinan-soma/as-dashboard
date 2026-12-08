// PROTOTYPE: drives the running app through the checks of ticket #15. Fake data only.
// Usage: BASE=http://127.0.0.1:3000 node scripts/check.mjs   (or BASE=https://<quick-tunnel>)
import { execFileSync } from 'node:child_process';
const BASE = process.env.BASE ?? 'http://127.0.0.1:3000';
const VIA_TUNNEL = !BASE.includes('127.0.0.1');
const H = 3600_000, M = 60_000;
let pass = 0, failN = 0;
const check = (name, ok, detail = '') => { ok ? pass++ : failN++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`); };

async function req(path, { method = 'GET', cookie, form, ip, json } = {}) {
  const headers = { origin: BASE };
  if (!VIA_TUNNEL) headers['x-forwarded-proto'] = 'http'; // locally: simulates cloudflared
  if (cookie) headers.cookie = `session=${cookie}`;
  if (ip && (!VIA_TUNNEL || ip === 'SPOOF')) headers['cf-connecting-ip'] = ip === 'SPOOF' ? '198.51.100.99' : ip; // locally: simulates Cloudflare; via tunnel: a spoof attempt
  let body;
  if (form) { body = new URLSearchParams(form); headers['content-type'] = 'application/x-www-form-urlencoded'; headers.accept = 'application/json'; headers['x-sveltekit-action'] = 'true'; }
  if (json) { body = JSON.stringify(json); headers['content-type'] = 'application/json'; }
  const r = await fetch(BASE + path, { method, headers, body, redirect: 'manual' });
  const setCookie = r.headers.get('set-cookie') ?? '';
  const session = /session=([^;]+)/.exec(setCookie)?.[1];
  const text = await r.text();
  let data; try { data = JSON.parse(text); } catch { data = text; }
  return { status: r.status, data, session };
}
const action = async (path, form, opts = {}) => req(path, { method: 'POST', form, ...opts });
const me = async (cookie) => (await req('/debug/me', { cookie })).data.user;
const advance = (ms) => req('/debug/advance', { method: 'POST', json: { ms } });
const cli = (email) => {
  try { return { ok: true, url: execFileSync('node', ['--env-file=.env', 'scripts/admin-link.mjs', email], { env: { ...process.env, PUBLIC_BASE_URL: BASE }, stdio: ['ignore', 'pipe', 'pipe'] }).toString().trim() }; }
  catch (e) { return { ok: false, err: e.stderr.toString().trim() }; }
};
const pathOf = (u) => new URL(u, BASE).pathname;
const login = (email, password, ip = '203.0.113.10') => action('/login', { email, password }, { ip });
const PW = 'correct horse battery';

await req('/debug/reset', { method: 'POST', json: {} });

console.log(`\n== Target: ${BASE}`);
const info = (await req('/debug/request', { ip: VIA_TUNNEL ? undefined : '198.51.100.99' })).data;
console.log('   app sees:', JSON.stringify(info));
if (VIA_TUNNEL) {
  check('origin seen by app is the public https URL', info.origin === BASE, info.origin);
  check('app gets a real client IP from CF-Connecting-IP', /^[0-9a-f.:]+$/.test(info.clientAddress) && info.clientAddress !== '127.0.0.1', 'ip hidden');
  const spoof = await req('/debug/request', { ip: 'SPOOF' });
  check('client-sent CF-Connecting-IP never reaches app (edge rejects)', spoof.status === 403 && JSON.stringify(spoof.data).includes('1000'), `status ${spoof.status}`);
} else check('getClientAddress() reads CF-Connecting-IP', info.clientAddress === '198.51.100.99');

console.log('\n== 1. First admin from server command, links single-use, re-issue kills old');
const a1 = cli('admin@example.test'), a2 = cli('admin@example.test');
check('command creates first admin and prints link', a1.ok && a1.url.includes('/setup/'));
check('command re-issues link for existing admin', a2.ok && a2.url !== a1.url);
check('command refuses non-admin email once an admin exists', !cli('someone@example.test').ok);
check('old link is void after re-issue', (await req(pathOf(a1.url))).status === 410);
check('new link opens', (await req(pathOf(a2.url))).status === 200);
check('password < 12 chars rejected', (await action(pathOf(a2.url), { password: 'short123456' })).data.status === 400);
check('common password rejected', (await action(pathOf(a2.url), { password: 'password1234' })).data.status === 400);
const set = await action(pathOf(a2.url), { password: PW });
check('setting password via link succeeds', set.data.type === 'redirect', JSON.stringify(set.data));
check('link cannot be used twice', (await action(pathOf(a2.url), { password: PW + 'x' })).data.status === 410);
const adminLogin = await login('admin@example.test', PW);
const admin = adminLogin.session;
check('admin logs in', admin && (await me(admin))?.role === 'admin', JSON.stringify(adminLogin.data));

console.log('\n== 2. Delete user → next request refused');
const added = await action('/?/addUser', { email: 'viewer@example.test', role: 'viewer' }, { cookie: admin });
const vlink = JSON.parse(added.data.data); // devalue-encoded
const linkPath = vlink[vlink[0].link];
await action(linkPath, { password: PW });
const viewer = (await login('viewer@example.test', PW)).session;
check('viewer logged in', (await me(viewer))?.email === 'viewer@example.test');
const relink = JSON.parse((await action('/?/issueLink', { id: 2 }, { cookie: admin })).data.data);
const relinkPath = relink[relink[0].link];
check('viewer is refused admin action', (await action('/?/issueLink', { id: 1 }, { cookie: viewer })).status === 403);
await action('/?/deleteUser', { id: 2 }, { cookie: admin });
check('deleted user: next request has no user', (await me(viewer)) === null);
check('deleted user: page redirects to /login', (await req('/', { cookie: viewer })).status === 303);
check('deleted user: outstanding link gone', (await req(relinkPath)).status === 410);
check('cannot delete last admin', (await action('/?/deleteUser', { id: 1 }, { cookie: admin })).data.status === 409);

console.log('\n== 3. Rate limits (per account, per IP)');
for (let i = 0; i < 5; i++) await login('admin@example.test', 'wrong password!', `203.0.113.${20 + i}`);
const locked = await login('admin@example.test', PW, '203.0.113.50');
check('6th try with CORRECT password blocked after 5 failures (from other IPs)', locked.data.status === 429, JSON.stringify(locked.data));
await advance(16 * M);
check('account unlocks after 15 min', !!(await login('admin@example.test', PW, '203.0.113.51')).session);
await advance(16 * M); // clear windows so the IP test starts at zero
for (let i = 0; i < 20; i++) await login(`nobody${i}@example.test`, 'x', '203.0.113.77');
check('21st attempt from one IP blocked', (await login('admin@example.test', PW, '203.0.113.77')).data.status === 429);
if (!VIA_TUNNEL) check('other IP unaffected', !!(await login('admin@example.test', PW, '203.0.113.78')).session);
console.log('   ipAttempts:', JSON.stringify((await req('/debug/limits')).data.ipAttempts).replace(/"[0-9a-f:.]+":/g, m => VIA_TUNNEL && !m.startsWith('"203') ? '"<my-ip>":' : m));

console.log('\n== 4. Session idle 8h, max 7d, password reset logs out');
await advance(16 * M);
let s = (await login('admin@example.test', PW, '203.0.113.90')).session;
await advance(8 * H - M);
check('active at 7h59m idle', !!(await me(s)));
await advance(8 * H + M);
check('expired after 8h01m idle', (await me(s)) === null);
s = (await login('admin@example.test', PW, '203.0.113.91')).session;
let alive = true, hours = 0;
while (alive && hours < 8 * 24) { await advance(7 * H); hours += 7; alive = !!(await me(s)); }
check('kept alive every 7h, dies at 7-day cap', !alive && hours >= 7 * 24 && hours <= 7 * 24 + 7, `died at ${hours}h`);
const s1 = (await login('admin@example.test', PW, '203.0.113.92')).session;
const l = JSON.parse((await action('/?/issueLink', { id: 1 }, { cookie: s1 })).data.data);
const lp = l[l[0].link];
check('old password still works before reset', !!(await login('admin@example.test', PW, '203.0.113.93')).session);
await advance(73 * H);
check('link expires after 72h', (await req(lp)).status === 410);
const s2 = (await login('admin@example.test', PW, '203.0.113.94')).session;
const l2 = JSON.parse((await action('/?/issueLink', { id: 1 }, { cookie: s2 })).data.data);
await action(l2[l2[0].link], { password: PW + ' new' });
check('setting new password ends existing sessions', (await me(s2)) === null);

console.log(`\n${pass} passed, ${failN} failed`);
process.exit(failN ? 1 : 0);

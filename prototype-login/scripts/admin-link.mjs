// Server-side command: create the first admin, or re-issue a link for an existing admin.
// Usage: pnpm admin-link <email>   (prints the link to stdout only; nothing is logged)
import { sql, ensureSchema } from '../src/lib/server/db.js';
import { issueSetupLink } from '../src/lib/server/links.js';

const email = process.argv[2]?.trim().toLowerCase();
const offset = Number(process.env.CLOCK_OFFSET_MS ?? 0); // PROTOTYPE: match the app's fake clock
if (!email) { console.error('usage: admin-link <email>'); process.exit(2); }
await ensureSchema();
const admins = await sql`select id, email from users where role = 'admin'`;
let userId;
if (admins.length === 0) {
  [{ id: userId }] = await sql`insert into users ${sql({ email, role: 'admin' })} returning id`;
} else if (admins.some((a) => a.email === email)) {
  userId = admins.find((a) => a.email === email).id;
} else {
  console.error('refused: an admin already exists and this email is not an admin');
  await sql.end(); process.exit(1);
}
const token = await issueSetupLink(userId, Date.now() + offset);
console.log(`${process.env.PUBLIC_BASE_URL}/setup/${token}`);
await sql.end();

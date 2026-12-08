// PROTOTYPE: scratch schema, created on boot.
import postgres from 'postgres';
export const sql = postgres(process.env.DATABASE_URL, { onnotice: () => {} });

export async function ensureSchema() {
  await sql`create table if not exists users (
    id serial primary key, email text unique not null,
    role text not null check (role in ('viewer','admin')), password_hash text)`;
  await sql`create table if not exists sessions (
    id_hash text primary key, user_id int not null references users on delete cascade,
    created_at bigint not null, last_seen_at bigint not null)`;
  await sql`create table if not exists setup_links (
    token_hash text primary key, user_id int unique not null references users on delete cascade,
    expires_at bigint not null)`;
}

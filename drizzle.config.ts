import { defineConfig } from 'drizzle-kit';

/** `pnpm db:generate` writes a migration from the schema; review it before you commit it. */
export default defineConfig({
	dialect: 'postgresql',
	schema: './src/lib/server/db/schema.ts',
	out: './drizzle'
});

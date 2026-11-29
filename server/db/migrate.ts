import 'dotenv/config';
import path from 'node:path';
import { migrate } from 'drizzle-orm/neon-serverless/migrator';
import { closeNeonDb, getNeonDb } from './index.js';
import { createLocalPgliteDb } from './local.js';

async function main() {
  if (process.env.DATABASE_URL) {
    const db = getNeonDb(process.env.DATABASE_URL);
    await migrate(db as unknown as Parameters<typeof migrate>[0], {
      migrationsFolder: path.resolve(process.cwd(), 'drizzle'),
    });
    await closeNeonDb();
    console.log('[bloom] Migrated Neon PostgreSQL database.');
    return;
  }

  const handle = await createLocalPgliteDb(path.resolve(process.cwd(), '.data/bloom-pg'));
  await handle.close();
  console.log('[bloom] Migrated local PGlite database (.data/bloom-pg).');
}

main().catch((err) => {
  console.error('[bloom] Migration failed:', err);
  process.exit(1);
});

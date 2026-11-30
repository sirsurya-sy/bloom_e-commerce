import 'dotenv/config';
import path from 'node:path';
import { closeNeonDb, getNeonDb } from './index.js';
import { createLocalPgliteDb } from './local.js';
import { seedDatabase } from './seed.js';

async function main() {
  const isProd = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
  const adminPassword = process.env.ADMIN_PASSWORD || (isProd ? undefined : 'bloom-dev-admin-2026');
  if (!adminPassword) {
    throw new Error('ADMIN_PASSWORD must be set in environment when seeding in production.');
  }

  if (process.env.DATABASE_URL) {
    const db = getNeonDb(process.env.DATABASE_URL);
    await seedDatabase(db, { adminPassword, syncAdminPassword: !!process.env.ADMIN_PASSWORD });
    await closeNeonDb();
    console.log('[bloom] Seeded Neon PostgreSQL database.');
    return;
  }

  const handle = await createLocalPgliteDb(path.resolve(process.cwd(), '.data/bloom-pg'));
  await seedDatabase(handle.db, { adminPassword, syncAdminPassword: !!process.env.ADMIN_PASSWORD });
  await handle.close();
  console.log('[bloom] Seeded local PGlite database.');
}

main().catch((err) => {
  console.error('[bloom] Seed failed:', err);
  process.exit(1);
});

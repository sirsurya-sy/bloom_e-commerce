import 'dotenv/config';
import path from 'node:path';
import { serve } from '@hono/node-server';
import { getNeonDb } from './db/index.js';
import { createLocalPgliteDb } from './db/local.js';
import { seedDatabase } from './db/seed.js';
import { createNodeFullstackApp } from './fullstack.js';
import { createLocalDiskStorage, createVercelBlobStorage } from './lib/storage.js';

async function start() {
  const port = Number(process.env.PORT || 3000);
  const adminPassword = process.env.ADMIN_PASSWORD || 'bloom-dev-admin-2026';

  let db;
  let dbMode = 'local-pglite';
  if (process.env.DATABASE_URL) {
    db = getNeonDb(process.env.DATABASE_URL);
    dbMode = 'neon-postgres';
  } else {
    const localHandle = await createLocalPgliteDb(path.resolve(process.cwd(), '.data/bloom-pg'));
    db = localHandle.db;
  }

  await seedDatabase(db, { adminPassword });

  const uploadDir = path.resolve(process.cwd(), '.data/uploads');
  const hasRemoteBlobCreds = Boolean(
    process.env.BLOB_READ_WRITE_TOKEN ||
      (process.env.BLOB_STORE_ID && process.env.VERCEL_OIDC_TOKEN)
  );
  const storage = hasRemoteBlobCreds
    ? createVercelBlobStorage(process.env.BLOB_READ_WRITE_TOKEN)
    : createLocalDiskStorage(uploadDir);

  const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const root = createNodeFullstackApp({
    db,
    storage,
    config: { allowedOrigins },
    uploadsRoot: './.data',
    publicRoot: './public',
  });

  serve({ fetch: root.fetch, port }, () => {
    console.log(`[bloom] Server running at http://localhost:${port} (db: ${dbMode})`);
    if (!process.env.ADMIN_PASSWORD) {
      console.log(
        `[bloom] Local dev admin seeded: ${process.env.ADMIN_EMAIL || 'admin@bloom.id'} / ${adminPassword}`
      );
    }
  });
}

start().catch((err) => {
  console.error('[bloom] Failed to start dev server:', err);
  process.exit(1);
});

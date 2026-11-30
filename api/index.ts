import { sql } from 'drizzle-orm';
import { createApiApp } from '../server/app.js';
import { getNeonDb } from '../server/db/index.js';
import { seedDatabase } from '../server/db/seed.js';
import {
  createUnconfiguredStorage,
  createVercelBlobStorage,
  hasVercelBlobConfigured,
} from '../server/lib/storage.js';

const db = getNeonDb();
const storage = hasVercelBlobConfigured()
  ? createVercelBlobStorage(process.env.BLOB_READ_WRITE_TOKEN)
  : createUnconfiguredStorage();

const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const app = createApiApp({ db, storage, config: { allowedOrigins } });

let seedPromise: Promise<void> | null = null;

function ensureSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = (async () => {
      await db.execute(
        sql`ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "addresses" jsonb DEFAULT '[]'::jsonb NOT NULL`
      );
      await db.execute(
        sql`ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "preferences" jsonb DEFAULT '{}'::jsonb NOT NULL`
      );
      await seedDatabase(db, {
        adminEmail: process.env.ADMIN_EMAIL,
        adminName: process.env.ADMIN_NAME,
        adminPassword: process.env.ADMIN_PASSWORD,
      });
    })().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

export default {
  async fetch(request: Request): Promise<Response> {
    await ensureSeeded();
    return app.fetch(request);
  },
};

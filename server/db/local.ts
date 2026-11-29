import fs from 'node:fs/promises';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import * as schema from './schema.js';
import type { BloomDb } from './types.js';

export interface LocalDbHandle {
  db: BloomDb;
  client: PGlite;
  close: () => Promise<void>;
}

export async function createLocalPgliteDb(dataDir?: string): Promise<LocalDbHandle> {
  if (dataDir) {
    await fs.mkdir(dataDir, { recursive: true });
  }
  const client = dataDir ? new PGlite(dataDir) : new PGlite();
  const db = drizzle(client, { schema }) as unknown as BloomDb;
  const migrationsFolder = path.resolve(process.cwd(), 'drizzle');
  await migrate(db as unknown as Parameters<typeof migrate>[0], { migrationsFolder });
  return {
    db,
    client,
    close: async () => {
      await client.close();
    },
  };
}

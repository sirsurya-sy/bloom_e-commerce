import dns from 'node:dns';
import net from 'node:net';
import { Pool, neonConfig } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import ws from 'ws';
import * as schema from './schema.js';
import type { BloomDb } from './types.js';

try {
  dns.setDefaultResultOrder('ipv4first');
  if (typeof net.setDefaultAutoSelectFamily === 'function') {
    net.setDefaultAutoSelectFamily(false);
  }
} catch {
  // Ignore in environments without Node dns/net defaults
}

neonConfig.webSocketConstructor = ws;

let cachedPool: Pool | null = null;
let cachedDb: BloomDb | null = null;

export function getNeonDb(connectionString = process.env.DATABASE_URL): BloomDb {
  if (!connectionString) {
    throw new Error('DATABASE_URL environment variable is required for Neon Postgres');
  }
  if (!cachedDb) {
    cachedPool = new Pool({ connectionString });
    cachedDb = drizzle(cachedPool, { schema }) as unknown as BloomDb;
  }
  return cachedDb;
}

export async function closeNeonDb(): Promise<void> {
  if (cachedPool) {
    await cachedPool.end();
    cachedPool = null;
    cachedDb = null;
  }
}

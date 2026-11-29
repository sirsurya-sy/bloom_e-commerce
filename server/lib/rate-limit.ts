import { eq } from 'drizzle-orm';
import { rateLimits } from '../db/schema.js';
import type { BloomDb } from '../db/types.js';

export async function checkRateLimit(
  db: BloomDb,
  key: string,
  maxAttempts: number,
  windowMs: number,
  now = Date.now()
): Promise<{ allowed: boolean; retryAfterSec: number }> {
  const existing = await db.select().from(rateLimits).where(eq(rateLimits.key, key)).limit(1);
  const row = existing[0];

  if (!row || now >= row.resetAt) {
    await db
      .insert(rateLimits)
      .values({ key, count: 1, resetAt: now + windowMs })
      .onConflictDoUpdate({
        target: rateLimits.key,
        set: { count: 1, resetAt: now + windowMs },
      });
    return { allowed: true, retryAfterSec: 0 };
  }

  if (row.count >= maxAttempts) {
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((row.resetAt - now) / 1000)) };
  }

  await db
    .update(rateLimits)
    .set({ count: row.count + 1 })
    .where(eq(rateLimits.key, key));

  return { allowed: true, retryAfterSec: 0 };
}

export async function clearRateLimit(db: BloomDb, key: string): Promise<void> {
  await db.delete(rateLimits).where(eq(rateLimits.key, key));
}

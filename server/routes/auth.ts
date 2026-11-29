import { eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import { sessions, users } from '../db/schema.js';
import {
  clearSessionCookie,
  generateSessionToken,
  hashPassword,
  hashToken,
  SESSION_TTL_MS,
  setSessionCookie,
  toSafeUser,
  uid,
  verifyPassword,
} from '../lib/auth.js';
import { jsonError } from '../lib/errors.js';
import { checkRateLimit, clearRateLimit } from '../lib/rate-limit.js';
import { parseJsonBody } from '../lib/validation.js';
import { requireAuth, type AppBindings } from '../middleware/session.js';

const registerSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(160),
  phone: z.string().trim().max(30).optional().default(''),
  password: z.string().min(6).max(128),
  remember: z.boolean().optional().default(true),
});

const loginSchema = z.object({
  email: z.string().trim().email().max(160),
  password: z.string().min(1).max(128),
  remember: z.boolean().optional().default(true),
});

const addressSchema = z.object({
  name: z.string().trim().min(1).max(100),
  phone: z.string().trim().min(1).max(30),
  address: z.string().trim().min(1).max(300),
  city: z.string().trim().min(1).max(100),
  postal: z.string().trim().min(1).max(20),
});

const profileUpdateSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  phone: z.string().trim().max(30).optional(),
  address: addressSchema.nullable().optional(),
  currentPassword: z.string().min(1).max(128).optional(),
  newPassword: z.string().min(6).max(128).optional(),
});

function getClientIp(c: { req: { header: (name: string) => string | undefined } }): string {
  const fwd = c.req.header('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  return c.req.header('x-real-ip') || 'unknown';
}

export function createAuthRoutes() {
  const router = new Hono<AppBindings>();

  router.get('/me', (c) => {
    return c.json({ user: c.get('user') });
  });

  router.post('/register', async (c) => {
    const parsed = await parseJsonBody(c, registerSchema);
    if (!parsed.ok) return parsed.response;

    const db = c.get('db');
    const ip = getClientIp(c);
    const rl = await checkRateLimit(db, `register:${ip}`, 15, 15 * 60 * 1000);
    if (!rl.allowed) {
      c.header('Retry-After', String(rl.retryAfterSec));
      return jsonError(c, 429, 'RATE_LIMITED', 'Too many registration attempts. Please try again later.');
    }

    const email = parsed.data.email.toLowerCase();
    const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
    if (existing.length > 0) {
      return jsonError(c, 409, 'EMAIL_EXISTS', 'Email is already registered');
    }

    const now = Date.now();
    const userId = uid('u_');
    const [created] = await db
      .insert(users)
      .values({
        id: userId,
        name: parsed.data.name,
        email,
        phone: parsed.data.phone,
        passwordHash: hashPassword(parsed.data.password),
        role: 'customer',
        address: null,
        createdAt: now,
      })
      .returning();

    const token = generateSessionToken();
    await db.insert(sessions).values({
      id: uid('ses_'),
      userId: created.id,
      tokenHash: hashToken(token),
      expiresAt: now + SESSION_TTL_MS,
      createdAt: now,
    });
    setSessionCookie(c, token, parsed.data.remember);

    return c.json({ user: toSafeUser(created) }, 201);
  });

  router.post('/login', async (c) => {
    const parsed = await parseJsonBody(c, loginSchema);
    if (!parsed.ok) return parsed.response;

    const db = c.get('db');
    const email = parsed.data.email.toLowerCase();
    const ip = getClientIp(c);
    const rlKey = `login:${ip}:${email}`;
    const rl = await checkRateLimit(db, rlKey, 15, 15 * 60 * 1000);
    if (!rl.allowed) {
      c.header('Retry-After', String(rl.retryAfterSec));
      return jsonError(c, 429, 'RATE_LIMITED', 'Too many login attempts. Please try again later.');
    }

    const found = await db.select().from(users).where(eq(users.email, email)).limit(1);
    const userRow = found[0];
    if (!userRow || !verifyPassword(parsed.data.password, userRow.passwordHash)) {
      return jsonError(c, 401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }

    await clearRateLimit(db, rlKey);
    const now = Date.now();
    const token = generateSessionToken();
    await db.insert(sessions).values({
      id: uid('ses_'),
      userId: userRow.id,
      tokenHash: hashToken(token),
      expiresAt: now + SESSION_TTL_MS,
      createdAt: now,
    });
    setSessionCookie(c, token, parsed.data.remember);

    return c.json({ user: toSafeUser(userRow) });
  });

  router.post('/logout', async (c) => {
    const sessionId = c.get('sessionId');
    if (sessionId) {
      await c.get('db').delete(sessions).where(eq(sessions.id, sessionId));
    }
    clearSessionCookie(c);
    return c.json({ ok: true });
  });

  router.patch('/profile', requireAuth, async (c) => {
    const parsed = await parseJsonBody(c, profileUpdateSchema);
    if (!parsed.ok) return parsed.response;

    const user = c.get('user')!;
    const db = c.get('db');
    const currentRows = await db.select().from(users).where(eq(users.id, user.id)).limit(1);
    const current = currentRows[0];
    if (!current) {
      return jsonError(c, 404, 'USER_NOT_FOUND', 'User not found');
    }

    const patch: Partial<typeof users.$inferInsert> = {};
    if (parsed.data.name !== undefined) patch.name = parsed.data.name;
    if (parsed.data.phone !== undefined) patch.phone = parsed.data.phone;
    if (parsed.data.address !== undefined) patch.address = parsed.data.address;
    if (parsed.data.newPassword !== undefined) {
      if (
        !parsed.data.currentPassword ||
        !verifyPassword(parsed.data.currentPassword, current.passwordHash)
      ) {
        return jsonError(c, 400, 'INVALID_CURRENT_PASSWORD', 'Current password is incorrect');
      }
      patch.passwordHash = hashPassword(parsed.data.newPassword);
    }

    if (Object.keys(patch).length === 0) {
      return c.json({ user: toSafeUser(current) });
    }

    const [updated] = await db
      .update(users)
      .set(patch)
      .where(eq(users.id, user.id))
      .returning();

    return c.json({ user: toSafeUser(updated) });
  });

  return router;
}

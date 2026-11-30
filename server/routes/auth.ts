import { and, desc, eq, gt, inArray, ne } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import {
  cartItems,
  orders,
  products,
  reviews,
  sessions,
  users,
  wishlists,
  type SavedAddress,
  type UserAddress,
  type UserPreferences,
} from '../db/schema.js';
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
import { fetchOrdersForUser } from '../lib/order-service.js';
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

const savedAddressSchema = addressSchema.extend({
  id: z.string().trim().min(1).max(60).optional(),
  label: z.string().trim().min(1).max(40).default('Utama'),
  isDefault: z.boolean().optional().default(false),
});

const preferencesSchema = z.object({
  seed: z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  mode: z.enum(['light', 'dark', 'system']).optional(),
  lang: z.enum(['id', 'en']).optional(),
  avatarColor: z.union([z.literal(''), z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/)]).optional(),
  avatarIcon: z.string().trim().max(40).optional(),
  bio: z.string().trim().max(240).optional(),
  notifications: z
    .object({
      orderUpdates: z.boolean().optional(),
      promoEmails: z.boolean().optional(),
      reviewReminders: z.boolean().optional(),
    })
    .optional(),
});

const profileUpdateSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  phone: z.string().trim().max(30).optional(),
  address: addressSchema.nullable().optional(),
  addresses: z.array(savedAddressSchema).max(10).optional(),
  preferences: preferencesSchema.optional(),
  currentPassword: z.string().min(1).max(128).optional(),
  newPassword: z.string().min(6).max(128).optional(),
});

const deleteAccountSchema = z.object({
  password: z.string().min(1).max(128),
});

const ACTIVE_ORDER_STATUSES = ['awaiting_payment', 'paid', 'processing', 'shipped'] as const;

function normalizeSavedAddresses(input: z.infer<typeof savedAddressSchema>[]): SavedAddress[] {
  const list: SavedAddress[] = input.map((a, idx) => ({
    id: a.id || uid('addr_'),
    label: a.label || (idx === 0 ? 'Utama' : `Alamat ${idx + 1}`),
    name: a.name,
    phone: a.phone,
    address: a.address,
    city: a.city,
    postal: a.postal,
    isDefault: !!a.isDefault,
  }));
  if (list.length > 0 && !list.some((a) => a.isDefault)) {
    list[0].isDefault = true;
  } else {
    let seenDefault = false;
    for (const item of list) {
      if (item.isDefault) {
        if (seenDefault) item.isDefault = false;
        else seenDefault = true;
      }
    }
  }
  return list;
}

function toLegacyAddress(addr: SavedAddress | null | undefined): UserAddress | null {
  if (!addr) return null;
  return {
    name: addr.name,
    phone: addr.phone,
    address: addr.address,
    city: addr.city,
    postal: addr.postal,
  };
}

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
        addresses: [],
        preferences: {},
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

  router.get('/dashboard', requireAuth, async (c) => {
    const user = c.get('user')!;
    const currentSessionId = c.get('sessionId');
    const db = c.get('db');
    const now = Date.now();

    const [myOrders, myReviews, wishRows, cartRows, sessionRows, allProducts] = await Promise.all([
      fetchOrdersForUser(db, user.id),
      db
        .select({
          id: reviews.id,
          productId: reviews.productId,
          rating: reviews.rating,
          title: reviews.title,
          text: reviews.text,
          helpful: reviews.helpful,
          verified: reviews.verified,
          createdAt: reviews.createdAt,
          productName: products.name,
          productImage: products.image,
        })
        .from(reviews)
        .leftJoin(products, eq(reviews.productId, products.id))
        .where(eq(reviews.userId, user.id))
        .orderBy(desc(reviews.createdAt)),
      db.select({ productId: wishlists.productId }).from(wishlists).where(eq(wishlists.userId, user.id)),
      db.select({ qty: cartItems.qty }).from(cartItems).where(eq(cartItems.userId, user.id)),
      db
        .select({
          id: sessions.id,
          createdAt: sessions.createdAt,
          expiresAt: sessions.expiresAt,
        })
        .from(sessions)
        .where(and(eq(sessions.userId, user.id), gt(sessions.expiresAt, now)))
        .orderBy(desc(sessions.createdAt)),
      db.select({ id: products.id, feeling: products.feeling }).from(products),
    ]);

    const productFeeling = new Map(allProducts.map((p) => [p.id, p.feeling]));
    const activeSet = new Set<string>(ACTIVE_ORDER_STATUSES);
    const validOrders = myOrders.filter((o) => o.status !== 'cancelled' && o.status !== 'expired');
    const totalSpent = validOrders.reduce((sum, o) => sum + (o.total || 0), 0);
    const activeOrders = myOrders.filter((o) => activeSet.has(o.status)).length;
    const deliveredOrders = myOrders.filter((o) => o.status === 'delivered').length;
    const cancelledOrders = myOrders.filter((o) => o.status === 'cancelled' || o.status === 'expired').length;
    const awaitingPaymentOrders = myOrders.filter((o) => o.status === 'awaiting_payment').length;
    const cartCount = cartRows.reduce((sum, r) => sum + (r.qty || 0), 0);
    const helpfulReceived = myReviews.reduce((sum, r) => sum + (r.helpful || 0), 0);

    const feelingCounts = new Map<string, number>();
    for (const o of validOrders) {
      for (const it of o.items) {
        if (!it.productId) continue;
        const feeling = productFeeling.get(it.productId);
        if (feeling) {
          feelingCounts.set(feeling, (feelingCounts.get(feeling) || 0) + (it.qty || 1));
        }
      }
    }
    let favoriteFeeling: string | null = null;
    let maxFeeling = 0;
    for (const [f, cnt] of feelingCounts.entries()) {
      if (cnt > maxFeeling) {
        maxFeeling = cnt;
        favoriteFeeling = f;
      }
    }

    type ActivityEvent = {
      id: string;
      type: 'order' | 'review' | 'account';
      status?: string;
      orderId?: string;
      productId?: string;
      title: string;
      at: number;
      amount?: number;
    };
    const activity: ActivityEvent[] = [];
    for (const o of myOrders) {
      const timeline = Array.isArray(o.timeline) && o.timeline.length > 0
        ? o.timeline
        : [{ status: o.status, at: o.createdAt }];
      for (let i = 0; i < timeline.length; i++) {
        const entry = timeline[i];
        activity.push({
          id: `ord_${o.id}_${i}`,
          type: 'order',
          status: entry.status,
          orderId: o.id,
          title: o.id,
          at: entry.at,
          amount: i === 0 ? o.total : undefined,
        });
      }
    }
    for (const r of myReviews) {
      activity.push({
        id: `rev_${r.id}`,
        type: 'review',
        productId: r.productId,
        title: r.productName?.id || r.productId,
        at: r.createdAt,
      });
    }
    activity.push({
      id: `acc_${user.id}`,
      type: 'account',
      title: user.email,
      at: user.createdAt,
    });
    activity.sort((a, b) => b.at - a.at);

    return c.json({
      user,
      stats: {
        totalOrders: myOrders.length,
        activeOrders,
        deliveredOrders,
        cancelledOrders,
        awaitingPaymentOrders,
        totalSpent,
        wishlistCount: wishRows.length,
        cartCount,
        reviewCount: myReviews.length,
        helpfulReceived,
        favoriteFeeling,
        memberSince: user.createdAt,
      },
      orders: myOrders,
      reviews: myReviews,
      sessions: sessionRows.map((s) => ({
        id: s.id,
        createdAt: s.createdAt,
        expiresAt: s.expiresAt,
        isCurrent: s.id === currentSessionId,
      })),
      activity: activity.slice(0, 25),
    });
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

    if (parsed.data.addresses !== undefined) {
      const normalized = normalizeSavedAddresses(parsed.data.addresses);
      patch.addresses = normalized;
      const def = normalized.find((a) => a.isDefault) || normalized[0] || null;
      patch.address = toLegacyAddress(def);
    } else if (parsed.data.address !== undefined) {
      patch.address = parsed.data.address;
      if (parsed.data.address) {
        const existingList = Array.isArray(current.addresses) ? current.addresses.slice() : [];
        if (existingList.length === 0) {
          patch.addresses = [
            { id: 'addr_default', label: 'Utama', isDefault: true, ...parsed.data.address },
          ];
        } else {
          const defIdx = existingList.findIndex((a) => a.isDefault);
          const idx = defIdx >= 0 ? defIdx : 0;
          existingList[idx] = { ...existingList[idx], ...parsed.data.address, isDefault: true };
          patch.addresses = existingList;
        }
      }
    }

    if (parsed.data.preferences !== undefined) {
      const curPrefs: UserPreferences = current.preferences ?? {};
      const nextPrefs = parsed.data.preferences;
      patch.preferences = {
        ...curPrefs,
        ...nextPrefs,
        notifications: {
          ...(curPrefs.notifications ?? {}),
          ...(nextPrefs.notifications ?? {}),
        },
      };
    }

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

    const updated = await db.transaction(async (tx) => {
      const [saved] = await tx
        .update(users)
        .set(patch)
        .where(eq(users.id, user.id))
        .returning();
      if (patch.name && patch.name !== current.name) {
        await tx
          .update(reviews)
          .set({ userName: patch.name })
          .where(eq(reviews.userId, user.id));
      }
      return saved;
    });

    return c.json({ user: toSafeUser(updated) });
  });

  router.delete('/sessions', requireAuth, async (c) => {
    const user = c.get('user')!;
    const currentSessionId = c.get('sessionId');
    const db = c.get('db');
    if (currentSessionId) {
      await db
        .delete(sessions)
        .where(and(eq(sessions.userId, user.id), ne(sessions.id, currentSessionId)));
    }
    return c.json({ ok: true });
  });

  router.delete('/sessions/:id', requireAuth, async (c) => {
    const user = c.get('user')!;
    const currentSessionId = c.get('sessionId');
    const targetId = c.req.param('id');
    if (targetId === currentSessionId) {
      return jsonError(c, 400, 'CANNOT_REVOKE_CURRENT_SESSION', 'Use logout to end your current session');
    }
    const db = c.get('db');
    const deleted = await db
      .delete(sessions)
      .where(and(eq(sessions.id, targetId), eq(sessions.userId, user.id)))
      .returning({ id: sessions.id });
    if (deleted.length === 0) {
      return jsonError(c, 404, 'SESSION_NOT_FOUND', 'Session not found');
    }
    return c.json({ ok: true });
  });

  router.delete('/account', requireAuth, async (c) => {
    const parsed = await parseJsonBody(c, deleteAccountSchema);
    if (!parsed.ok) return parsed.response;

    const user = c.get('user')!;
    const db = c.get('db');
    const currentRows = await db.select().from(users).where(eq(users.id, user.id)).limit(1);
    const current = currentRows[0];
    if (!current) {
      return jsonError(c, 404, 'USER_NOT_FOUND', 'User not found');
    }

    if (!verifyPassword(parsed.data.password, current.passwordHash)) {
      return jsonError(c, 400, 'INVALID_CURRENT_PASSWORD', 'Current password is incorrect');
    }

    const activeOrders = await db
      .select({ id: orders.id })
      .from(orders)
      .where(and(eq(orders.userId, user.id), inArray(orders.status, [...ACTIVE_ORDER_STATUSES])));
    if (activeOrders.length > 0) {
      return jsonError(
        c,
        409,
        'ACTIVE_ORDERS_EXIST',
        'Complete or cancel active orders before deleting your account',
        { count: activeOrders.length, orderIds: activeOrders.map((o) => o.id) }
      );
    }

    if (current.role === 'admin') {
      const otherAdmins = await db
        .select({ id: users.id })
        .from(users)
        .where(and(eq(users.role, 'admin'), ne(users.id, user.id)))
        .limit(1);
      if (otherAdmins.length === 0) {
        return jsonError(c, 409, 'LAST_ADMIN', 'Cannot delete the only administrator account');
      }
    }

    await db.transaction(async (tx) => {
      await tx
        .update(reviews)
        .set({ userId: null, userName: 'Pelanggan Bloom' })
        .where(eq(reviews.userId, user.id));
      await tx
        .update(orders)
        .set({ userId: null })
        .where(eq(orders.userId, user.id));
      await tx.delete(users).where(eq(users.id, user.id));
    });

    clearSessionCookie(c);
    return c.json({ ok: true });
  });

  return router;
}

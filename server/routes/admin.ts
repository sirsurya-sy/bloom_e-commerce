import { desc, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import {
  coupons,
  orderItems,
  orders,
  products,
  reviews,
  users,
  type LocalizedText,
} from '../db/schema.js';
import { toSafeUser, uid } from '../lib/auth.js';
import { jsonError } from '../lib/errors.js';
import { fetchAllOrders, restockOrderItems } from '../lib/order-service.js';
import { ALLOWED_IMAGE_MIME, detectImageMime, MAX_UPLOAD_BYTES } from '../lib/storage.js';
import { buildScheduleForOrder, COURIERS } from '../lib/tracking.js';
import { localizedTextSchema, parseJsonBody } from '../lib/validation.js';
import { requireAdmin, type AppBindings } from '../middleware/session.js';

const productBodySchema = z.object({
  id: z.string().trim().min(1).max(80).optional(),
  sku: z.string().trim().min(1).max(64).optional(),
  feeling: z.enum(['love', 'gratitude', 'joy', 'care', 'celebration', 'sympathy']).default('love'),
  type: z.enum(['bouquet', 'box', 'vase', 'basket']).default('bouquet'),
  price: z.number().int().positive().max(100_000_000),
  compareAt: z.number().int().min(0).max(100_000_000).optional().default(0),
  sizePrices: z
    .object({
      s: z.number().int().positive().optional(),
      m: z.number().int().positive().optional(),
      l: z.number().int().positive().optional(),
    })
    .nullable()
    .optional()
    .default(null),
  stock: z.number().int().min(0).max(100_000).default(0),
  sold: z.number().int().min(0).max(10_000_000).optional().default(0),
  hue: z.tuple([z.number(), z.number()]).optional().default([345, 20]),
  petals: z.number().int().min(3).max(32).optional().default(6),
  badges: z.array(z.enum(['bestseller', 'new', 'sale'])).optional().default([]),
  dimensions: z.string().trim().max(100).optional().default('± 42 × 32 cm'),
  name: localizedTextSchema,
  flowers: localizedTextSchema,
  meaning: localizedTextSchema,
  desc: localizedTextSchema,
  careTips: localizedTextSchema.optional().default({
    id: 'Ganti air setiap 2 hari dan potong miring ujung tangkai 1 cm.',
    en: 'Change water every 2 days and trim stems diagonally by 1 cm.',
  }),
  image: z.string().trim().max(1000).optional().default(''),
  images: z.array(z.string().trim().max(1000)).max(6).optional().default([]),
  active: z.boolean().optional().default(true),
});

const productPatchSchema = productBodySchema.partial();

const orderUpdateSchema = z.object({
  status: z.enum(['awaiting_payment', 'paid', 'processing', 'shipped', 'delivered', 'cancelled']).optional(),
  resi: z.string().trim().max(64).optional(),
  courierName: z.string().trim().max(80).optional(),
  displayEtaAt: z.number().int().positive().optional(),
  location: z.string().trim().max(200).optional(),
  note: z.string().trim().max(500).optional(),
  manualHold: z.boolean().optional(),
});

const couponSchema = z.object({
  code: z.string().trim().min(1).max(32).regex(/^[A-Za-z0-9_-]+$/),
  type: z.enum(['percent', 'fixed', 'shipping']).default('percent'),
  value: z.number().int().min(0).max(100_000_000).default(0),
  min: z.number().int().min(0).max(100_000_000).default(0),
  active: z.boolean().default(true),
  label: localizedTextSchema,
});

const roleSchema = z.object({
  role: z.enum(['customer', 'admin']),
});

export function createAdminRoutes() {
  const router = new Hono<AppBindings>();
  router.use('*', requireAdmin);

  router.get('/overview', async (c) => {
    const db = c.get('db');
    const [allProducts, allOrders, allCoupons, allUsers, allReviews] = await Promise.all([
      db.select().from(products).orderBy(desc(products.createdAt)),
      fetchAllOrders(db),
      db.select().from(coupons),
      db.select().from(users).orderBy(desc(users.createdAt)),
      db.select().from(reviews).orderBy(desc(reviews.createdAt)),
    ]);

    return c.json({
      products: allProducts,
      orders: allOrders,
      coupons: allCoupons,
      users: allUsers.map(toSafeUser),
      reviews: allReviews.map(({ userId: _uid, ...r }) => r),
    });
  });

  router.post('/products', async (c) => {
    const parsed = await parseJsonBody(c, productBodySchema);
    if (!parsed.ok) return parsed.response;

    const db = c.get('db');
    const d = parsed.data;
    const id = d.id || uid('p');
    const sku = d.sku || `BLM-${id.slice(-4).toUpperCase()}`;

    const [created] = await db
      .insert(products)
      .values({
        id,
        sku,
        feeling: d.feeling,
        type: d.type,
        price: d.price,
        compareAt: d.compareAt,
        sizePrices: d.sizePrices,
        stock: d.stock,
        sold: d.sold,
        hue: d.hue,
        petals: d.petals,
        badges: d.badges,
        dimensions: d.dimensions,
        name: d.name,
        flowers: d.flowers,
        meaning: d.meaning,
        desc: d.desc,
        careTips: d.careTips,
        image: d.image,
        images: d.images,
        active: d.active,
        createdAt: Date.now(),
      })
      .returning();

    return c.json({ product: created }, 201);
  });

  router.patch('/products/:id', async (c) => {
    const parsed = await parseJsonBody(c, productPatchSchema);
    if (!parsed.ok) return parsed.response;

    const db = c.get('db');
    const id = c.req.param('id');
    const existing = await db.select().from(products).where(eq(products.id, id)).limit(1);
    if (existing.length === 0) {
      return jsonError(c, 404, 'PRODUCT_NOT_FOUND', 'Product not found');
    }

    const patch = { ...parsed.data };
    delete patch.id;
    const [updated] = await db
      .update(products)
      .set(patch)
      .where(eq(products.id, id))
      .returning();

    return c.json({ product: updated });
  });

  router.delete('/products/:id', async (c) => {
    const db = c.get('db');
    const id = c.req.param('id');
    const deleted = await db.delete(products).where(eq(products.id, id)).returning({ id: products.id });
    if (deleted.length === 0) {
      return jsonError(c, 404, 'PRODUCT_NOT_FOUND', 'Product not found');
    }
    return c.json({ ok: true });
  });

  router.patch('/orders/:id', async (c) => {
    const parsed = await parseJsonBody(c, orderUpdateSchema);
    if (!parsed.ok) return parsed.response;

    const db = c.get('db');
    const id = c.req.param('id');
    const d = parsed.data;

    const updated = await db.transaction(async (tx) => {
      const found = await tx.select().from(orders).where(eq(orders.id, id)).limit(1);
      const order = found[0];
      if (!order) return null;

      const now = Date.now();
      const tracking = { ...order.tracking };
      const payment = { ...order.payment };
      let timeline = order.timeline.slice();
      let trackingLogs = order.trackingLogs.slice();
      let trackingSchedule = order.trackingSchedule.slice();
      let manualHold = order.manualHold;
      let status = order.status;
      let resi = order.resi;

      if (d.courierName) {
        const matchedCourier = COURIERS.find((cr) => cr.name === d.courierName);
        tracking.courier = matchedCourier ?? { ...tracking.courier, name: d.courierName };
      }
      if (d.resi) {
        tracking.resi = d.resi;
        resi = d.resi;
      }
      if (d.displayEtaAt) {
        tracking.displayEtaAt = d.displayEtaAt;
      }

      const nextStatus = d.status ?? status;
      if (typeof d.manualHold === 'boolean') {
        manualHold = d.manualHold;
        if (!manualHold && ['paid', 'processing', 'shipped'].includes(nextStatus)) {
          trackingSchedule = buildScheduleForOrder(
            order.delivery,
            order.recipient,
            tracking.courier,
            now
          );
        }
      } else if (['cancelled', 'delivered'].includes(nextStatus) || d.note) {
        manualHold = true;
      }

      const wasCancelled = status === 'cancelled';
      if (d.status && d.status !== status) {
        status = d.status;
        timeline.push({ status, at: now, ...(d.note ? { note: d.note } : {}) });
        if (status !== 'awaiting_payment' && status !== 'cancelled' && payment.status === 'pending') {
          payment.status = 'paid';
          payment.paidAt = now;
        }
        if (status === 'delivered') {
          tracking.deliveredAt = now;
          if (payment.status === 'cod') {
            payment.status = 'paid';
            payment.paidAt = now;
          }
        }
        if (status === 'cancelled' && !wasCancelled) {
          const items = await tx
            .select({ productId: orderItems.productId, qty: orderItems.qty })
            .from(orderItems)
            .where(eq(orderItems.orderId, order.id));
          await restockOrderItems(tx, items);
        }
      }

      if (d.status || d.note || d.location) {
        const logNote: LocalizedText = d.note
          ? { id: d.note, en: d.note }
          : { id: `Status pesanan diperbarui ke "${status}".`, en: `Order status updated to "${status}".` };
        const logLoc: LocalizedText = d.location
          ? { id: d.location, en: d.location }
          : tracking.currentLocation || { id: 'Bloom Studio', en: 'Bloom Studio' };
        tracking.currentNote = logNote;
        tracking.currentLocation = logLoc;
        tracking.lastUpdateAt = now;
        trackingLogs.push({ status, note: logNote, location: logLoc, at: now });
      }

      const [saved] = await tx
        .update(orders)
        .set({
          status,
          resi,
          payment,
          tracking,
          trackingLogs,
          trackingSchedule,
          timeline,
          manualHold,
        })
        .where(eq(orders.id, order.id))
        .returning();

      return saved;
    });

    if (!updated) {
      return jsonError(c, 404, 'ORDER_NOT_FOUND', 'Order not found');
    }
    return c.json({ order: updated });
  });

  router.delete('/orders/:id', async (c) => {
    const db = c.get('db');
    const id = c.req.param('id');

    const deletedId = await db.transaction(async (tx) => {
      const found = await tx.select().from(orders).where(eq(orders.id, id)).limit(1);
      const order = found[0];
      if (!order) return null;

      if (!['cancelled', 'delivered'].includes(order.status)) {
        const items = await tx
          .select({ productId: orderItems.productId, qty: orderItems.qty })
          .from(orderItems)
          .where(eq(orderItems.orderId, id));
        await restockOrderItems(tx, items);
      }

      await tx.delete(orders).where(eq(orders.id, id));
      return id;
    });

    if (!deletedId) {
      return jsonError(c, 404, 'ORDER_NOT_FOUND', 'Order not found');
    }
    return c.json({ ok: true, id: deletedId });
  });

  router.post('/coupons', async (c) => {
    const parsed = await parseJsonBody(c, couponSchema);
    if (!parsed.ok) return parsed.response;

    const db = c.get('db');
    const code = parsed.data.code.toUpperCase();
    const values = {
      code,
      type: parsed.data.type,
      value: parsed.data.value,
      min: parsed.data.min,
      active: parsed.data.active,
      label: parsed.data.label,
    };

    const [saved] = await db
      .insert(coupons)
      .values(values)
      .onConflictDoUpdate({ target: coupons.code, set: values })
      .returning();

    return c.json({ coupon: saved });
  });

  router.delete('/coupons/:code', async (c) => {
    const db = c.get('db');
    const code = c.req.param('code').trim().toUpperCase();
    await db.delete(coupons).where(eq(coupons.code, code));
    return c.json({ ok: true });
  });

  router.patch('/users/:id/role', async (c) => {
    const parsed = await parseJsonBody(c, roleSchema);
    if (!parsed.ok) return parsed.response;

    const me = c.get('user')!;
    const targetId = c.req.param('id');
    if (me.id === targetId) {
      return jsonError(c, 400, 'CANNOT_MODIFY_SELF', 'You cannot change your own role');
    }

    const db = c.get('db');
    const [updated] = await db
      .update(users)
      .set({ role: parsed.data.role })
      .where(eq(users.id, targetId))
      .returning();
    if (!updated) {
      return jsonError(c, 404, 'USER_NOT_FOUND', 'User not found');
    }
    return c.json({ user: toSafeUser(updated) });
  });

  router.delete('/users/:id', async (c) => {
    const me = c.get('user')!;
    const targetId = c.req.param('id');
    if (me.id === targetId) {
      return jsonError(c, 400, 'CANNOT_DELETE_SELF', 'You cannot delete your own account');
    }
    const db = c.get('db');
    const deleted = await db.delete(users).where(eq(users.id, targetId)).returning({ id: users.id });
    if (deleted.length === 0) {
      return jsonError(c, 404, 'USER_NOT_FOUND', 'User not found');
    }
    return c.json({ ok: true });
  });

  router.delete('/reviews/:id', async (c) => {
    const db = c.get('db');
    const id = c.req.param('id');
    const deleted = await db.delete(reviews).where(eq(reviews.id, id)).returning({ id: reviews.id });
    if (deleted.length === 0) {
      return jsonError(c, 404, 'REVIEW_NOT_FOUND', 'Review not found');
    }
    return c.json({ ok: true });
  });

  router.post('/upload', async (c) => {
    let body: Record<string, unknown>;
    try {
      body = await c.req.parseBody();
    } catch {
      return jsonError(c, 400, 'INVALID_MULTIPART', 'Expected multipart form-data upload');
    }

    const file = body.file;
    if (!(file instanceof File)) {
      return jsonError(c, 400, 'MISSING_FILE', 'Image file field "file" is required');
    }
    if (file.size <= 0 || file.size > MAX_UPLOAD_BYTES) {
      return jsonError(c, 413, 'FILE_TOO_LARGE', 'Image must be between 1 byte and 4 MB');
    }
    if (file.type && !ALLOWED_IMAGE_MIME.has(file.type)) {
      return jsonError(c, 422, 'INVALID_FILE_TYPE', 'Only JPEG, PNG, and WebP images are allowed');
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    const detectedMime = detectImageMime(bytes);
    if (!detectedMime) {
      return jsonError(c, 422, 'INVALID_IMAGE_CONTENT', 'Uploaded file is not a valid JPEG, PNG, or WebP image');
    }

    try {
      const result = await c.get('storage').uploadImage({
        bytes,
        mime: detectedMime,
        originalName: file.name || 'image.jpg',
      });
      return c.json(result, 201);
    } catch (err) {
      if (err instanceof Error && err.message === 'STORAGE_NOT_CONFIGURED') {
        return jsonError(
          c,
          503,
          'STORAGE_NOT_CONFIGURED',
          'Blob storage is not configured. Set BLOB_READ_WRITE_TOKEN in Vercel environment variables.'
        );
      }
      throw err;
    }
  });

  return router;
}

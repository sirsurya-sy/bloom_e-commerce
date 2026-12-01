import crypto from 'node:crypto';
import { and, eq, gte, ne, or, sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import {
  cartItems,
  coupons,
  orderItems,
  orders,
  products,
  users,
  type LocalizedText,
  type OrderItemSnapshot,
  type PaymentInfo,
} from '../db/schema.js';
import { jsonError } from '../lib/errors.js';
import {
  attachItemsToOrders,
  fetchOrdersForUser,
  restockOrderItems,
  syncOrderProgressList,
  type FullOrder,
} from '../lib/order-service.js';
import { computeOrderTotals, priceForSize, validateCouponRecord } from '../lib/pricing.js';
import { COURIERS, computeEtaAt, initTrackingState, makeResi } from '../lib/tracking.js';
import { parseJsonBody } from '../lib/validation.js';
import { requireAuth, type AppBindings } from '../middleware/session.js';

const DAY = 86400000;

const createOrderSchema = z.object({
  recipient: z.object({
    name: z.string().trim().min(1).max(100),
    phone: z.string().trim().min(1).max(30),
    address: z.string().trim().min(1).max(300),
    city: z.string().trim().min(1).max(100),
    postal: z.string().trim().min(1).max(20),
    note: z.string().trim().max(300).optional().default(''),
  }),
  sender: z
    .object({
      name: z.string().trim().max(100).optional(),
      anonymous: z.boolean().optional().default(false),
    })
    .optional(),
  cardMessage: z.string().trim().max(500).optional().default(''),
  delivery: z.object({
    method: z.enum(['regular', 'express', 'pickup']),
    date: z.string().trim().max(20).optional().default(''),
    slot: z.string().trim().max(20).optional().default('09-12'),
  }),
  payment: z.object({
    method: z.enum(['bank', 'ewallet', 'qris', 'card', 'cod']),
    channel: z.string().trim().max(40).optional().default(''),
  }),
  coupon: z.string().trim().max(64).nullable().optional().default(null),
  items: z
    .array(
      z.object({
        productId: z.string().trim().min(1),
        size: z.enum(['s', 'm', 'l']).optional().default('m'),
        qty: z.number().int().min(1).max(99),
        note: z.string().trim().max(300).optional().default(''),
      })
    )
    .min(1)
    .optional(),
});

class OrderTxError extends Error {
  constructor(
    public status: 400 | 404 | 409 | 422,
    public code: string,
    message: string
  ) {
    super(message);
  }
}

function generateOrderId(now: number): string {
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `BLM${now.toString(36).slice(-5).toUpperCase()}${suffix}`;
}

function maskPhone(phone: string): string {
  const digits = phone.replace(/\s+/g, '');
  if (digits.length <= 4) return '****';
  return `${digits.slice(0, 3)}****${digits.slice(-4)}`;
}

function redactOrderForPublic(order: FullOrder): FullOrder {
  return {
    ...order,
    cardMessage: '',
    sender: { name: 'Pelanggan Bloom', anonymous: true },
    recipient: {
      name: order.recipient.name.split(' ')[0] || 'Penerima',
      phone: maskPhone(order.recipient.phone),
      address: order.recipient.city,
      city: order.recipient.city,
      postal: '***',
    },
  };
}

export function createOrderRoutes() {
  const router = new Hono<AppBindings>();

  router.get('/', requireAuth, async (c) => {
    const user = c.get('user')!;
    const list = await fetchOrdersForUser(c.get('db'), user.id);
    return c.json({ orders: list });
  });

  router.post('/', requireAuth, async (c) => {
    const parsed = await parseJsonBody(c, createOrderSchema);
    if (!parsed.ok) return parsed.response;

    const user = c.get('user')!;
    const db = c.get('db');
    const rawKey = c.req.header('idempotency-key')?.trim();
    const idempotencyKey = rawKey ? rawKey.slice(0, 128) : null;

    try {
      const result = await db.transaction(async (tx) => {
        if (idempotencyKey) {
          const existing = await tx
            .select()
            .from(orders)
            .where(and(eq(orders.userId, user.id), eq(orders.idempotencyKey, idempotencyKey)))
            .limit(1);
          if (existing[0]) {
            const [full] = await attachItemsToOrders(tx as unknown as typeof db, [existing[0]]);
            return { order: full, replayed: true };
          }
        }

        const requestedLines = parsed.data.items
          ? parsed.data.items
          : await tx
              .select({
                productId: cartItems.productId,
                size: cartItems.size,
                qty: cartItems.qty,
                note: cartItems.note,
              })
              .from(cartItems)
              .where(eq(cartItems.userId, user.id));

        if (requestedLines.length === 0) {
          throw new OrderTxError(400, 'EMPTY_CART', 'Your cart is empty');
        }

        const snapshots: OrderItemSnapshot[] = [];
        for (const reqLine of requestedLines) {
          const found = await tx
            .select()
            .from(products)
            .where(and(eq(products.id, reqLine.productId), eq(products.active, true)))
            .limit(1);
          const product = found[0];
          if (!product) {
            throw new OrderTxError(404, 'PRODUCT_NOT_FOUND', `Product ${reqLine.productId} not found`);
          }

          const updatedProd = await tx
            .update(products)
            .set({
              stock: sql`${products.stock} - ${reqLine.qty}`,
              sold: sql`${products.sold} + ${reqLine.qty}`,
            })
            .where(
              and(
                eq(products.id, product.id),
                eq(products.active, true),
                gte(products.stock, reqLine.qty)
              )
            )
            .returning();

          if (updatedProd.length === 0) {
            throw new OrderTxError(
              409,
              'OUT_OF_STOCK',
              `Insufficient stock for ${product.name.id}`
            );
          }

          const size = reqLine.size === 's' || reqLine.size === 'l' ? reqLine.size : 'm';
          const unitPrice = priceForSize(product, size);
          snapshots.push({
            productId: product.id,
            name: product.name,
            price: unitPrice,
            qty: reqLine.qty,
            size,
            image: product.image,
            note: reqLine.note || '',
          });
        }

        let couponRecord = null;
        if (parsed.data.coupon) {
          const code = parsed.data.coupon.trim().toUpperCase();
          if (code) {
            const cRows = await tx.select().from(coupons).where(eq(coupons.code, code)).limit(1);
            couponRecord = cRows[0] ?? null;
            const rawSubtotal = snapshots.reduce((s, it) => s + it.price * it.qty, 0);
            const validation = validateCouponRecord(couponRecord, rawSubtotal);
            if (!validation.ok) {
              throw new OrderTxError(
                422,
                validation.error === 'min' ? 'COUPON_MIN_NOT_MET' : 'INVALID_COUPON',
                validation.error === 'min'
                  ? `Minimum subtotal Rp${validation.min} is required for coupon ${code}`
                  : `Coupon ${code} is invalid or inactive`
              );
            }
          }
        }

        const totals = computeOrderTotals(
          snapshots.map((it) => it.price * it.qty),
          parsed.data.delivery.method,
          couponRecord
        );

        const now = Date.now();
        const isCod = parsed.data.payment.method === 'cod';
        const orderId = generateOrderId(now);
        const awaitingNote: LocalizedText = {
          id: 'Menunggu konfirmasi pembayaran pelanggan.',
          en: 'Awaiting customer payment confirmation.',
        };
        const initLoc: LocalizedText = { id: 'Sistem Bloom', en: 'Bloom Checkout' };
        const courier = COURIERS[Math.floor(Math.random() * COURIERS.length)];
        const resi = makeResi(orderId, parsed.data.delivery.method);

        const payment: PaymentInfo = {
          method: parsed.data.payment.method,
          channel: parsed.data.payment.channel,
          status: isCod ? 'cod' : 'pending',
          expiresAt: isCod ? null : now + DAY,
          paidAt: null,
          ref:
            parsed.data.payment.method === 'bank'
              ? `8808${String(crypto.randomInt(100000000000, 999999999999))}`
              : `BLM-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
        };

        const initialStatus = isCod ? 'processing' : 'awaiting_payment';
        const timeline = isCod
          ? [
              { status: 'awaiting_payment', at: now },
              { status: 'processing', at: now },
            ]
          : [{ status: 'awaiting_payment', at: now }];

        const trackingSetup = isCod
          ? initTrackingState({
              orderId,
              delivery: parsed.data.delivery,
              recipient: parsed.data.recipient,
              existingCourier: courier,
              existingResi: resi,
              existingLogs: [],
              status: 'processing',
              baseTs: now,
              startProcessing: true,
            })
          : {
              tracking: {
                resi,
                courier,
                displayEtaAt: computeEtaAt(parsed.data.delivery, now),
                deliveredAt: null,
                currentNote: awaitingNote,
                currentLocation: initLoc,
                lastUpdateAt: now,
              },
              trackingLogs: [{ status: 'awaiting_payment', note: awaitingNote, location: initLoc, at: now }],
              trackingSchedule: [],
            };

        const [inserted] = await tx
          .insert(orders)
          .values({
            id: orderId,
            userId: user.id,
            resi,
            idempotencyKey,
            subtotal: totals.subtotal,
            shipping: totals.shipping,
            discount: totals.discount,
            total: totals.total,
            coupon: totals.coupon ? totals.coupon.code : null,
            recipient: parsed.data.recipient,
            sender: {
              name: parsed.data.sender?.name || user.name,
              anonymous: !!parsed.data.sender?.anonymous,
            },
            cardMessage: parsed.data.cardMessage,
            delivery: parsed.data.delivery,
            payment,
            tracking: trackingSetup.tracking,
            trackingLogs: trackingSetup.trackingLogs,
            trackingSchedule: trackingSetup.trackingSchedule,
            timeline,
            manualHold: false,
            seeded: false,
            status: initialStatus,
            createdAt: now,
          })
          .returning();

        await tx.insert(orderItems).values(
          snapshots.map((it, idx) => ({
            id: `${orderId}_it_${idx + 1}`,
            orderId,
            productId: it.productId,
            name: it.name,
            price: it.price,
            qty: it.qty,
            size: it.size,
            image: it.image,
            note: it.note,
          }))
        );

        await tx
          .update(users)
          .set({
            address: {
              name: parsed.data.recipient.name,
              phone: parsed.data.recipient.phone,
              address: parsed.data.recipient.address,
              city: parsed.data.recipient.city,
              postal: parsed.data.recipient.postal,
            },
          })
          .where(eq(users.id, user.id));

        await tx.delete(cartItems).where(eq(cartItems.userId, user.id));

        return { order: { ...inserted, items: snapshots } as FullOrder, replayed: false };
      });

      return c.json({ order: result.order }, result.replayed ? 200 : 201);
    } catch (err) {
      if (err instanceof OrderTxError) {
        return jsonError(c, err.status, err.code, err.message);
      }
      throw err;
    }
  });

  router.get('/:id', requireAuth, async (c) => {
    const db = c.get('db');
    const user = c.get('user')!;
    const q = c.req.param('id').trim().toUpperCase();

    const rows = await db
      .select()
      .from(orders)
      .where(or(eq(sql`upper(${orders.id})`, q), eq(sql`upper(${orders.resi})`, q)))
      .limit(1);

    if (rows.length === 0) {
      return jsonError(c, 404, 'ORDER_NOT_FOUND', 'Order not found');
    }

    const row = rows[0];
    if (user.role !== 'admin' && row.userId !== user.id) {
      return jsonError(c, 403, 'FORBIDDEN', 'You do not have access to this order');
    }

    const [synced] = await syncOrderProgressList(db, [row]);
    const [full] = await attachItemsToOrders(db, [synced]);
    return c.json({ order: full });
  });

  router.post('/:id/pay', requireAuth, async (c) => {
    const db = c.get('db');
    const user = c.get('user')!;
    const orderId = c.req.param('id').trim().toUpperCase();

    try {
      const updated = await db.transaction(async (tx) => {
        const found = await tx
          .select()
          .from(orders)
          .where(eq(sql`upper(${orders.id})`, orderId))
          .limit(1);
        const order = found[0];
        if (!order) {
          throw new OrderTxError(404, 'ORDER_NOT_FOUND', 'Order not found');
        }
        if (user.role !== 'admin' && order.userId !== user.id) {
          throw new OrderTxError(403 as 400, 'FORBIDDEN', 'Forbidden');
        }

        const now = Date.now();
        if (order.status !== 'awaiting_payment') {
          const [full] = await attachItemsToOrders(tx as unknown as typeof db, [order]);
          return full;
        }
        if (order.payment.expiresAt && now > order.payment.expiresAt) {
          throw new OrderTxError(409, 'PAYMENT_EXPIRED', 'Payment window has expired');
        }

        const trackingSetup = initTrackingState({
          orderId: order.id,
          delivery: order.delivery,
          recipient: order.recipient,
          existingCourier: order.tracking.courier,
          existingResi: order.tracking.resi || order.resi,
          existingLogs: order.trackingLogs,
          status: 'paid',
          baseTs: now,
          startProcessing: false,
        });

        const [saved] = await tx
          .update(orders)
          .set({
            status: 'paid',
            payment: { ...order.payment, status: 'paid', paidAt: now },
            timeline: [...order.timeline, { status: 'paid', at: now }],
            tracking: trackingSetup.tracking,
            trackingLogs: trackingSetup.trackingLogs,
            trackingSchedule: trackingSetup.trackingSchedule,
            manualHold: false,
          })
          .where(eq(orders.id, order.id))
          .returning();

        const [full] = await attachItemsToOrders(tx as unknown as typeof db, [saved]);
        return full;
      });

      return c.json({ order: updated });
    } catch (err) {
      if (err instanceof OrderTxError) {
        if (err.code === 'FORBIDDEN') return jsonError(c, 403, 'FORBIDDEN', 'Forbidden');
        return jsonError(c, err.status, err.code, err.message);
      }
      throw err;
    }
  });

  router.post('/:id/cancel', requireAuth, async (c) => {
    const db = c.get('db');
    const user = c.get('user')!;
    const orderId = c.req.param('id').trim().toUpperCase();

    try {
      const updated = await db.transaction(async (tx) => {
        const found = await tx
          .select()
          .from(orders)
          .where(eq(sql`upper(${orders.id})`, orderId))
          .limit(1);
        const order = found[0];
        if (!order) {
          throw new OrderTxError(404, 'ORDER_NOT_FOUND', 'Order not found');
        }
        if (user.role !== 'admin' && order.userId !== user.id) {
          throw new OrderTxError(403 as 400, 'FORBIDDEN', 'Forbidden');
        }
        if (!['awaiting_payment', 'paid'].includes(order.status)) {
          throw new OrderTxError(
            409,
            'CANNOT_CANCEL',
            'Order can no longer be cancelled at its current stage'
          );
        }

        const now = Date.now();
        const note: LocalizedText = {
          id: 'Dibatalkan oleh pelanggan',
          en: 'Cancelled by customer',
        };
        const loc: LocalizedText = { id: 'Sistem Bloom', en: 'Bloom System' };

        const [saved] = await tx
          .update(orders)
          .set({
            status: 'cancelled',
            manualHold: true,
            timeline: [...order.timeline, { status: 'cancelled', at: now, note: note.id }],
            tracking: {
              ...order.tracking,
              currentNote: note,
              currentLocation: loc,
              lastUpdateAt: now,
            },
            trackingLogs: [...order.trackingLogs, { status: 'cancelled', note, location: loc, at: now }],
          })
          .where(eq(orders.id, order.id))
          .returning();

        const items = await tx
          .select({ productId: orderItems.productId, qty: orderItems.qty })
          .from(orderItems)
          .where(eq(orderItems.orderId, order.id));
        await restockOrderItems(tx, items);

        const [full] = await attachItemsToOrders(tx as unknown as typeof db, [saved]);
        return full;
      });

      return c.json({ order: updated });
    } catch (err) {
      if (err instanceof OrderTxError) {
        if (err.code === 'FORBIDDEN') return jsonError(c, 403, 'FORBIDDEN', 'Forbidden');
        return jsonError(c, err.status, err.code, err.message);
      }
      throw err;
    }
  });

  router.delete('/:id', requireAuth, async (c) => {
    const user = c.get('user')!;
    const db = c.get('db');
    const id = c.req.param('id');

    const found = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
    const order = found[0];
    if (!order) {
      return jsonError(c, 404, 'ORDER_NOT_FOUND', 'Order not found');
    }
    if (order.userId !== user.id && user.role !== 'admin') {
      return jsonError(c, 403, 'FORBIDDEN', 'Forbidden');
    }
    if (!['delivered', 'cancelled'].includes(order.status)) {
      return jsonError(
        c,
        409,
        'ORDER_ACTIVE',
        'Active orders cannot be deleted from history. Cancel the order first.'
      );
    }

    await db.delete(orders).where(eq(orders.id, id));
    return c.json({ ok: true, id });
  });

  return router;
}

export function createTrackingRoutes() {
  const router = new Hono<AppBindings>();

  router.get('/sample', async (c) => {
    const db = c.get('db');
    const user = c.get('user');

    if (user) {
      const mine = await fetchOrdersForUser(db, user.id);
      const trackable = mine.filter((o) => o.status !== 'awaiting_payment');
      if (trackable.length > 0) {
        return c.json({
          samples: trackable.slice(0, 3).map((o) => ({ id: o.id, status: o.status })),
        });
      }
    }

    const fallback = await db
      .select({ id: orders.id, status: orders.status })
      .from(orders)
      .where(and(eq(orders.seeded, true), ne(orders.status, 'awaiting_payment')))
      .limit(1);

    return c.json({ samples: fallback });
  });

  router.get('/:query', async (c) => {
    const db = c.get('db');
    const user = c.get('user');
    const q = c.req.param('query').trim().toUpperCase();
    if (!q) {
      return jsonError(c, 400, 'INVALID_QUERY', 'Tracking query is required');
    }

    const rows = await db
      .select()
      .from(orders)
      .where(or(eq(sql`upper(${orders.id})`, q), eq(sql`upper(${orders.resi})`, q)))
      .limit(1);

    if (rows.length === 0) {
      return jsonError(c, 404, 'ORDER_NOT_FOUND', 'Order not found');
    }

    const [synced] = await syncOrderProgressList(db, [rows[0]]);
    const [full] = await attachItemsToOrders(db, [synced]);
    const isPrivileged = !!user && (user.role === 'admin' || full.userId === user.id);

    return c.json({
      order: isPrivileged ? full : redactOrderForPublic(full),
      redacted: !isPrivileged,
    });
  });

  return router;
}

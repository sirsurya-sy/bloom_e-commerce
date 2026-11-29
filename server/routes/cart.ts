import { and, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import { cartItems, products } from '../db/schema.js';
import { uid } from '../lib/auth.js';
import { getDetailedCart } from '../lib/cart-service.js';
import { jsonError } from '../lib/errors.js';
import { parseJsonBody } from '../lib/validation.js';
import { requireAuth, type AppBindings } from '../middleware/session.js';

const addCartSchema = z.object({
  productId: z.string().trim().min(1).max(80),
  size: z.enum(['s', 'm', 'l']).optional().default('m'),
  qty: z.number().int().min(1).max(99).optional().default(1),
  note: z.string().trim().max(300).optional().default(''),
});

const patchCartSchema = z.object({
  qty: z.number().int().min(1).max(99),
});

export function createCartRoutes() {
  const router = new Hono<AppBindings>();
  router.use('*', requireAuth);

  router.get('/', async (c) => {
    const user = c.get('user')!;
    const cart = await getDetailedCart(c.get('db'), user.id);
    return c.json(cart);
  });

  router.post('/', async (c) => {
    const parsed = await parseJsonBody(c, addCartSchema);
    if (!parsed.ok) return parsed.response;

    const user = c.get('user')!;
    const db = c.get('db');
    const { productId, size, qty, note } = parsed.data;

    const foundProducts = await db
      .select()
      .from(products)
      .where(and(eq(products.id, productId), eq(products.active, true)))
      .limit(1);
    const product = foundProducts[0];
    if (!product || product.stock <= 0) {
      return jsonError(c, 409, 'OUT_OF_STOCK', 'Product is unavailable or out of stock');
    }

    const existing = await db
      .select()
      .from(cartItems)
      .where(
        and(
          eq(cartItems.userId, user.id),
          eq(cartItems.productId, productId),
          eq(cartItems.size, size),
          eq(cartItems.note, note)
        )
      )
      .limit(1);

    if (existing[0]) {
      const nextQty = Math.min(product.stock, existing[0].qty + qty);
      await db.update(cartItems).set({ qty: nextQty }).where(eq(cartItems.id, existing[0].id));
    } else {
      await db.insert(cartItems).values({
        id: uid('l_'),
        userId: user.id,
        productId,
        size,
        qty: Math.min(product.stock, qty),
        note,
        addedAt: Date.now(),
      });
    }

    const cart = await getDetailedCart(db, user.id);
    return c.json(cart, 201);
  });

  router.patch('/:lineId', async (c) => {
    const parsed = await parseJsonBody(c, patchCartSchema);
    if (!parsed.ok) return parsed.response;

    const user = c.get('user')!;
    const db = c.get('db');
    const lineId = c.req.param('lineId');

    const rows = await db
      .select({ line: cartItems, product: products })
      .from(cartItems)
      .innerJoin(products, eq(cartItems.productId, products.id))
      .where(and(eq(cartItems.id, lineId), eq(cartItems.userId, user.id)))
      .limit(1);

    if (rows.length === 0) {
      return jsonError(c, 404, 'CART_ITEM_NOT_FOUND', 'Cart line item not found');
    }

    const { product } = rows[0];
    if (product.stock <= 0 || !product.active) {
      return jsonError(c, 409, 'OUT_OF_STOCK', 'Product is out of stock');
    }

    const clampedQty = Math.max(1, Math.min(product.stock, parsed.data.qty));
    await db.update(cartItems).set({ qty: clampedQty }).where(eq(cartItems.id, lineId));

    const cart = await getDetailedCart(db, user.id);
    return c.json({ qty: clampedQty, ...cart });
  });

  router.delete('/:lineId', async (c) => {
    const user = c.get('user')!;
    const db = c.get('db');
    const lineId = c.req.param('lineId');

    const existing = await db
      .select()
      .from(cartItems)
      .where(and(eq(cartItems.id, lineId), eq(cartItems.userId, user.id)))
      .limit(1);

    if (existing.length === 0) {
      return jsonError(c, 404, 'CART_ITEM_NOT_FOUND', 'Cart line item not found');
    }

    await db.delete(cartItems).where(and(eq(cartItems.id, lineId), eq(cartItems.userId, user.id)));
    const cart = await getDetailedCart(db, user.id);
    return c.json({ removed: existing[0], ...cart });
  });

  router.delete('/', async (c) => {
    const user = c.get('user')!;
    const db = c.get('db');
    await db.delete(cartItems).where(eq(cartItems.userId, user.id));
    return c.json({ lines: [], summary: { subtotal: 0, shipping: 0, discount: 0, total: 0, coupon: null } });
  });

  return router;
}

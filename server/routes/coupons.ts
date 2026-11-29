import { eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import { coupons } from '../db/schema.js';
import { getDetailedCart } from '../lib/cart-service.js';
import { validateCouponRecord } from '../lib/pricing.js';
import { parseJsonBody } from '../lib/validation.js';
import type { AppBindings } from '../middleware/session.js';

const validateSchema = z.object({
  code: z.string().trim().min(1).max(64),
  subtotal: z.number().int().nonnegative().optional(),
});

export function createCouponRoutes() {
  const router = new Hono<AppBindings>();

  router.post('/validate', async (c) => {
    const parsed = await parseJsonBody(c, validateSchema);
    if (!parsed.ok) return parsed.response;

    const db = c.get('db');
    const user = c.get('user');
    const code = parsed.data.code.toUpperCase();

    let subtotal = parsed.data.subtotal;
    if (subtotal === undefined) {
      if (user) {
        const cartData = await getDetailedCart(db, user.id);
        subtotal = cartData.summary.subtotal;
      } else {
        subtotal = 0;
      }
    }

    const found = await db.select().from(coupons).where(eq(coupons.code, code)).limit(1);
    const result = validateCouponRecord(found[0], subtotal);
    return c.json(result);
  });

  return router;
}

import { and, desc, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { products, wishlists } from '../db/schema.js';
import { jsonError } from '../lib/errors.js';
import { requireAuth, type AppBindings } from '../middleware/session.js';

async function getWishlistIds(db: AppBindings['Variables']['db'], userId: string): Promise<string[]> {
  const rows = await db
    .select({ productId: wishlists.productId })
    .from(wishlists)
    .where(eq(wishlists.userId, userId))
    .orderBy(desc(wishlists.createdAt));
  return rows.map((r) => r.productId);
}

export function createWishlistRoutes() {
  const router = new Hono<AppBindings>();
  router.use('*', requireAuth);

  router.get('/', async (c) => {
    const user = c.get('user')!;
    const ids = await getWishlistIds(c.get('db'), user.id);
    return c.json({ ids });
  });

  router.post('/:productId', async (c) => {
    const user = c.get('user')!;
    const db = c.get('db');
    const productId = c.req.param('productId');

    const prod = await db
      .select({ id: products.id })
      .from(products)
      .where(eq(products.id, productId))
      .limit(1);
    if (prod.length === 0) {
      return jsonError(c, 404, 'PRODUCT_NOT_FOUND', 'Product not found');
    }

    const existing = await db
      .select()
      .from(wishlists)
      .where(and(eq(wishlists.userId, user.id), eq(wishlists.productId, productId)))
      .limit(1);

    let added: boolean;
    if (existing.length > 0) {
      await db
        .delete(wishlists)
        .where(and(eq(wishlists.userId, user.id), eq(wishlists.productId, productId)));
      added = false;
    } else {
      await db.insert(wishlists).values({
        userId: user.id,
        productId,
        createdAt: Date.now(),
      });
      added = true;
    }

    const ids = await getWishlistIds(db, user.id);
    return c.json({ added, ids });
  });

  router.delete('/:productId', async (c) => {
    const user = c.get('user')!;
    const db = c.get('db');
    const productId = c.req.param('productId');

    await db
      .delete(wishlists)
      .where(and(eq(wishlists.userId, user.id), eq(wishlists.productId, productId)));
    const ids = await getWishlistIds(db, user.id);
    return c.json({ ids });
  });

  return router;
}

import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { Hono } from 'hono';
import { products, reviewHelpfulVotes } from '../db/schema.js';
import { getOrCreateVoterKey } from '../lib/auth.js';
import { jsonError } from '../lib/errors.js';
import { getProductReviewStats, getPublicReviewsForProduct } from '../lib/review-stats.js';
import type { AppBindings } from '../middleware/session.js';

export function createProductRoutes() {
  const router = new Hono<AppBindings>();

  router.get('/', async (c) => {
    const db = c.get('db');
    const q = (c.req.query('q') || '').trim().toLowerCase();
    const feeling = c.req.query('feeling') || 'all';
    const type = c.req.query('type') || 'all';
    const sort = c.req.query('sort') || 'popular';
    const page = Math.max(1, Number(c.req.query('page') || 1) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(c.req.query('pageSize') || 50) || 50));

    const conditions = [eq(products.active, true)];
    if (feeling !== 'all') conditions.push(eq(products.feeling, feeling));
    if (type !== 'all') conditions.push(eq(products.type, type));

    const orderExpr =
      sort === 'newest'
        ? desc(products.createdAt)
        : sort === 'price_asc'
          ? asc(products.price)
          : sort === 'price_desc'
            ? desc(products.price)
            : desc(products.sold);

    let list = await db
      .select()
      .from(products)
      .where(and(...conditions))
      .orderBy(orderExpr);

    if (q) {
      const terms = q.split(/\s+/).filter(Boolean);
      list = list.filter((p) => {
        const hay = [
          p.sku,
          p.name.id,
          p.name.en,
          p.flowers.id,
          p.flowers.en,
          p.meaning.id,
          p.meaning.en,
          p.desc.id,
          p.desc.en,
          p.feeling,
          p.type,
        ]
          .join(' ')
          .toLowerCase();
        return terms.every((term) => hay.includes(term));
      });
    }

    const totalItems = list.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
    const offset = (page - 1) * pageSize;
    const paged = list.slice(offset, offset + pageSize);

    return c.json({
      data: paged,
      pagination: { page, pageSize, totalItems, totalPages },
    });
  });

  router.get('/:id', async (c) => {
    const db = c.get('db');
    const id = c.req.param('id');
    const user = c.get('user');
    const rows = await db
      .select()
      .from(products)
      .where(and(eq(products.id, id), eq(products.active, true)))
      .limit(1);

    if (rows.length === 0) {
      return jsonError(c, 404, 'PRODUCT_NOT_FOUND', 'Product not found');
    }

    const [productReviews, stats] = await Promise.all([
      getPublicReviewsForProduct(db, id),
      getProductReviewStats(db, id),
    ]);

    let votedIds = new Set<string>();
    if (productReviews.length > 0 && user) {
      const voterKey = getOrCreateVoterKey(c, user.id);
      const votes = await db
        .select({ reviewId: reviewHelpfulVotes.reviewId })
        .from(reviewHelpfulVotes)
        .where(
          and(
            eq(reviewHelpfulVotes.voterKey, voterKey),
            inArray(
              reviewHelpfulVotes.reviewId,
              productReviews.map((r) => r.id)
            )
          )
        );
      votedIds = new Set(votes.map((v) => v.reviewId));
    }

    return c.json({
      product: rows[0],
      stats,
      reviews: productReviews.map(({ userId: _uid, ...r }) => ({
        ...r,
        isMine: !!user && _uid === user.id,
        helpfulByMe: votedIds.has(r.id),
      })),
    });
  });

  router.get('/:id/reviews', async (c) => {
    const db = c.get('db');
    const id = c.req.param('id');
    const [productReviews, stats] = await Promise.all([
      getPublicReviewsForProduct(db, id),
      getProductReviewStats(db, id),
    ]);
    return c.json({
      stats,
      reviews: productReviews.map(({ userId: _uid, ...r }) => r),
    });
  });

  return router;
}

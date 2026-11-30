import { and, eq, sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import { orderItems, orders, products, reviewHelpfulVotes, reviews } from '../db/schema.js';
import { getOrCreateVoterKey, uid } from '../lib/auth.js';
import { jsonError } from '../lib/errors.js';
import { getProductReviewStats } from '../lib/review-stats.js';
import { localizedTextSchema, parseJsonBody } from '../lib/validation.js';
import { requireAuth, type AppBindings } from '../middleware/session.js';

const createReviewSchema = z.object({
  productId: z.string().trim().min(1).max(80),
  rating: z.number().int().min(1).max(5),
  title: localizedTextSchema,
  text: localizedTextSchema,
});

const updateReviewSchema = z.object({
  rating: z.number().int().min(1).max(5).optional(),
  title: localizedTextSchema.optional(),
  text: localizedTextSchema.optional(),
});

export function createReviewRoutes() {
  const router = new Hono<AppBindings>();

  router.post('/', requireAuth, async (c) => {
    const parsed = await parseJsonBody(c, createReviewSchema);
    if (!parsed.ok) return parsed.response;

    const user = c.get('user')!;
    const db = c.get('db');
    const { productId, rating, title, text } = parsed.data;

    const prod = await db
      .select({ id: products.id })
      .from(products)
      .where(and(eq(products.id, productId), eq(products.active, true)))
      .limit(1);
    if (prod.length === 0) {
      return jsonError(c, 404, 'PRODUCT_NOT_FOUND', 'Product not found');
    }

    const existing = await db
      .select({ id: reviews.id })
      .from(reviews)
      .where(and(eq(reviews.productId, productId), eq(reviews.userId, user.id)))
      .limit(1);
    if (existing.length > 0) {
      return jsonError(c, 409, 'ALREADY_REVIEWED', 'You have already reviewed this product');
    }

    const purchasedRows = await db
      .select({ id: orders.id })
      .from(orders)
      .innerJoin(orderItems, eq(orderItems.orderId, orders.id))
      .where(
        and(
          eq(orders.userId, user.id),
          eq(orders.status, 'delivered'),
          eq(orderItems.productId, productId)
        )
      )
      .limit(1);

    const [created] = await db
      .insert(reviews)
      .values({
        id: uid('r_'),
        productId,
        userId: user.id,
        userName: user.name,
        rating,
        title,
        text,
        helpful: 0,
        verified: purchasedRows.length > 0,
        createdAt: Date.now(),
      })
      .returning();

    const stats = await getProductReviewStats(db, productId);
    const { userId: _uid, ...publicReview } = created;
    return c.json({ review: publicReview, stats }, 201);
  });

  router.post('/:id/helpful', async (c) => {
    const db = c.get('db');
    const user = c.get('user');
    const reviewId = c.req.param('id');
    const voterKey = getOrCreateVoterKey(c, user?.id ?? null);

    const updated = await db.transaction(async (tx) => {
      const target = await tx.select().from(reviews).where(eq(reviews.id, reviewId)).limit(1);
      if (target.length === 0) return null;

      const existingVote = await tx
        .select()
        .from(reviewHelpfulVotes)
        .where(
          and(
            eq(reviewHelpfulVotes.reviewId, reviewId),
            eq(reviewHelpfulVotes.voterKey, voterKey)
          )
        )
        .limit(1);

      let delta = 0;
      let voted = false;
      if (existingVote.length > 0) {
        await tx
          .delete(reviewHelpfulVotes)
          .where(
            and(
              eq(reviewHelpfulVotes.reviewId, reviewId),
              eq(reviewHelpfulVotes.voterKey, voterKey)
            )
          );
        delta = -1;
        voted = false;
      } else {
        await tx.insert(reviewHelpfulVotes).values({ reviewId, voterKey });
        delta = 1;
        voted = true;
      }

      const [saved] = await tx
        .update(reviews)
        .set({ helpful: sql`GREATEST(0, ${reviews.helpful} + ${delta})` })
        .where(eq(reviews.id, reviewId))
        .returning();

      const { userId: _uid, ...publicReview } = saved;
      return { review: { ...publicReview, helpfulByMe: voted } };
    });

    if (!updated) {
      return jsonError(c, 404, 'REVIEW_NOT_FOUND', 'Review not found');
    }

    return c.json(updated);
  });

  router.patch('/:id', requireAuth, async (c) => {
    const parsed = await parseJsonBody(c, updateReviewSchema);
    if (!parsed.ok) return parsed.response;

    const user = c.get('user')!;
    const db = c.get('db');
    const reviewId = c.req.param('id');

    const rows = await db.select().from(reviews).where(eq(reviews.id, reviewId)).limit(1);
    const target = rows[0];
    if (!target) {
      return jsonError(c, 404, 'REVIEW_NOT_FOUND', 'Review not found');
    }
    if (target.userId !== user.id && user.role !== 'admin') {
      return jsonError(c, 403, 'FORBIDDEN', 'You can only edit your own reviews');
    }

    const patch: Partial<typeof reviews.$inferInsert> = {};
    if (parsed.data.rating !== undefined) patch.rating = parsed.data.rating;
    if (parsed.data.title !== undefined) patch.title = parsed.data.title;
    if (parsed.data.text !== undefined) patch.text = parsed.data.text;

    const [saved] =
      Object.keys(patch).length > 0
        ? await db.update(reviews).set(patch).where(eq(reviews.id, reviewId)).returning()
        : [target];

    const stats = await getProductReviewStats(db, saved.productId);
    const { userId: _uid, ...publicReview } = saved;
    return c.json({ review: publicReview, stats });
  });

  router.delete('/:id', requireAuth, async (c) => {
    const user = c.get('user')!;
    const db = c.get('db');
    const reviewId = c.req.param('id');

    const rows = await db.select().from(reviews).where(eq(reviews.id, reviewId)).limit(1);
    const target = rows[0];
    if (!target) {
      return jsonError(c, 404, 'REVIEW_NOT_FOUND', 'Review not found');
    }
    if (target.userId !== user.id && user.role !== 'admin') {
      return jsonError(c, 403, 'FORBIDDEN', 'You can only delete your own reviews');
    }

    await db.delete(reviews).where(eq(reviews.id, reviewId));
    const stats = await getProductReviewStats(db, target.productId);
    return c.json({ ok: true, productId: target.productId, stats });
  });

  return router;
}

import { desc, eq, gte } from 'drizzle-orm';
import { Hono } from 'hono';
import { products, reviews, wishlists } from '../db/schema.js';
import { getDetailedCart } from '../lib/cart-service.js';
import { computeReviewStatsMap } from '../lib/review-stats.js';
import type { AppBindings } from '../middleware/session.js';

export function createBootstrapRoutes() {
  const router = new Hono<AppBindings>();

  router.get('/', async (c) => {
    const db = c.get('db');
    const user = c.get('user');

    const [activeProducts, ratingRows, topReviews] = await Promise.all([
      db.select().from(products).where(eq(products.active, true)).orderBy(desc(products.createdAt)),
      db.select({ productId: reviews.productId, rating: reviews.rating }).from(reviews),
      db
        .select({
          id: reviews.id,
          productId: reviews.productId,
          userName: reviews.userName,
          rating: reviews.rating,
          title: reviews.title,
          text: reviews.text,
          helpful: reviews.helpful,
          verified: reviews.verified,
          createdAt: reviews.createdAt,
        })
        .from(reviews)
        .where(gte(reviews.rating, 5))
        .orderBy(desc(reviews.createdAt))
        .limit(6),
    ]);

    let cartLines: Awaited<ReturnType<typeof getDetailedCart>>['lines'] = [];
    let wishlistIds: string[] = [];

    if (user) {
      const [cartData, wishRows] = await Promise.all([
        getDetailedCart(db, user.id),
        db
          .select({ productId: wishlists.productId })
          .from(wishlists)
          .where(eq(wishlists.userId, user.id))
          .orderBy(desc(wishlists.createdAt)),
      ]);
      cartLines = cartData.lines;
      wishlistIds = wishRows.map((w) => w.productId);
    }

    return c.json({
      user,
      products: activeProducts,
      reviewStats: computeReviewStatsMap(ratingRows),
      featuredReviews: topReviews,
      cart: cartLines,
      wishlist: wishlistIds,
    });
  });

  return router;
}

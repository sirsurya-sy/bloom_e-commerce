import { desc, eq } from 'drizzle-orm';
import { reviews } from '../db/schema.js';
import type { BloomDb } from '../db/types.js';

export interface ReviewStats {
  avg: number;
  count: number;
  dist: [number, number, number, number, number];
}

export function computeReviewStatsMap(
  rows: Array<{ productId: string; rating: number }>
): Record<string, ReviewStats> {
  const grouped = new Map<string, number[]>();
  for (const r of rows) {
    const arr = grouped.get(r.productId) ?? [];
    arr.push(r.rating);
    grouped.set(r.productId, arr);
  }

  const out: Record<string, ReviewStats> = {};
  grouped.forEach((ratings, productId) => {
    const dist: [number, number, number, number, number] = [0, 0, 0, 0, 0];
    let sum = 0;
    for (const rating of ratings) {
      if (rating >= 1 && rating <= 5) dist[rating - 1] += 1;
      sum += rating;
    }
    out[productId] = {
      avg: Math.round((sum / ratings.length) * 10) / 10,
      count: ratings.length,
      dist,
    };
  });
  return out;
}

export async function getProductReviewStats(db: BloomDb, productId: string): Promise<ReviewStats> {
  const rows = await db
    .select({ productId: reviews.productId, rating: reviews.rating })
    .from(reviews)
    .where(eq(reviews.productId, productId));
  return computeReviewStatsMap(rows)[productId] ?? { avg: 0, count: 0, dist: [0, 0, 0, 0, 0] };
}

export async function getPublicReviewsForProduct(db: BloomDb, productId: string) {
  return db
    .select({
      id: reviews.id,
      productId: reviews.productId,
      userId: reviews.userId,
      userName: reviews.userName,
      rating: reviews.rating,
      title: reviews.title,
      text: reviews.text,
      helpful: reviews.helpful,
      verified: reviews.verified,
      createdAt: reviews.createdAt,
    })
    .from(reviews)
    .where(eq(reviews.productId, productId))
    .orderBy(desc(reviews.createdAt));
}

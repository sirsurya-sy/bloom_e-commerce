import { asc, eq } from 'drizzle-orm';
import { cartItems, products } from '../db/schema.js';
import type { BloomDb } from '../db/types.js';
import { computeOrderTotals, priceForSize } from './pricing.js';

export async function getDetailedCart(db: BloomDb, userId: string) {
  const rows = await db
    .select({
      line: cartItems,
      product: products,
    })
    .from(cartItems)
    .innerJoin(products, eq(cartItems.productId, products.id))
    .where(eq(cartItems.userId, userId))
    .orderBy(asc(cartItems.addedAt));

  const lines = rows
    .filter(({ product }) => product.active !== false)
    .map(({ line, product }) => {
      const unit = priceForSize(product, line.size);
      return {
        id: line.id,
        productId: line.productId,
        size: line.size,
        qty: line.qty,
        note: line.note,
        addedAt: line.addedAt,
        product,
        unit,
        total: unit * line.qty,
      };
    });

  const summary = computeOrderTotals(
    lines.map((l) => l.total),
    'regular',
    null
  );

  return { lines, summary };
}

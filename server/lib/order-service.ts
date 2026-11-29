import { desc, eq, inArray, sql } from 'drizzle-orm';
import { orderItems, orders, products, type OrderItemSnapshot } from '../db/schema.js';
import type { BloomDb } from '../db/types.js';
import { evaluateOrderProgress } from './tracking.js';

export type OrderRow = typeof orders.$inferSelect;
export type OrderItemRow = typeof orderItems.$inferSelect;

export interface FullOrder extends OrderRow {
  items: OrderItemSnapshot[];
}

export async function attachItemsToOrders(db: BloomDb, rows: OrderRow[]): Promise<FullOrder[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const itemRows = await db
    .select()
    .from(orderItems)
    .where(inArray(orderItems.orderId, ids));

  const byOrder = new Map<string, OrderItemSnapshot[]>();
  for (const row of itemRows) {
    const arr = byOrder.get(row.orderId) ?? [];
    arr.push({
      productId: row.productId,
      name: row.name,
      price: row.price,
      qty: row.qty,
      size: (row.size === 's' || row.size === 'l' ? row.size : 'm'),
      image: row.image,
      note: row.note,
    });
    byOrder.set(row.orderId, arr);
  }

  return rows.map((row) => ({
    ...row,
    items: byOrder.get(row.id) ?? [],
  }));
}

export async function restockOrderItems(
  tx: Pick<BloomDb, 'update'>,
  items: Array<{ productId: string | null; qty: number }>
) {
  for (const it of items) {
    if (!it.productId || it.qty <= 0) continue;
    await tx
      .update(products)
      .set({
        stock: sql`${products.stock} + ${it.qty}`,
        sold: sql`GREATEST(0, ${products.sold} - ${it.qty})`,
      })
      .where(eq(products.id, it.productId));
  }
}

export async function syncOrderProgressList(db: BloomDb, rows: OrderRow[]): Promise<OrderRow[]> {
  const now = Date.now();
  const updated: OrderRow[] = [];

  for (const row of rows) {
    const needsSync =
      (row.status === 'awaiting_payment' && row.payment.expiresAt && now > row.payment.expiresAt) ||
      (!row.manualHold &&
        ['paid', 'processing', 'shipped'].includes(row.status) &&
        row.trackingSchedule.some((cp) => !cp.done && cp.at <= now));

    if (!needsSync) {
      updated.push(row);
      continue;
    }

    const copy: OrderRow = {
      ...row,
      payment: { ...row.payment },
      tracking: { ...row.tracking },
      trackingLogs: row.trackingLogs.slice(),
      trackingSchedule: row.trackingSchedule.slice(),
      timeline: row.timeline.slice(),
    };
    const { changed, expiredNow } = evaluateOrderProgress(copy, now);
    if (!changed) {
      updated.push(row);
      continue;
    }

    await db.transaction(async (tx) => {
      await tx
        .update(orders)
        .set({
          status: copy.status,
          payment: copy.payment,
          tracking: copy.tracking,
          trackingLogs: copy.trackingLogs,
          trackingSchedule: copy.trackingSchedule,
          timeline: copy.timeline,
        })
        .where(eq(orders.id, copy.id));

      if (expiredNow) {
        const items = await tx
          .select({ productId: orderItems.productId, qty: orderItems.qty })
          .from(orderItems)
          .where(eq(orderItems.orderId, copy.id));
        await restockOrderItems(tx, items);
      }
    });

    updated.push(copy);
  }

  return updated;
}

export async function fetchOrdersForUser(db: BloomDb, userId: string): Promise<FullOrder[]> {
  const rows = await db
    .select()
    .from(orders)
    .where(eq(orders.userId, userId))
    .orderBy(desc(orders.createdAt));
  const synced = await syncOrderProgressList(db, rows);
  return attachItemsToOrders(db, synced);
}

export async function fetchAllOrders(db: BloomDb): Promise<FullOrder[]> {
  const rows = await db.select().from(orders).orderBy(desc(orders.createdAt));
  const synced = await syncOrderProgressList(db, rows);
  return attachItemsToOrders(db, synced);
}

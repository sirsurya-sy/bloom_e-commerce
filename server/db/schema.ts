import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export interface LocalizedText {
  id: string;
  en: string;
}

export interface UserAddress {
  name: string;
  phone: string;
  address: string;
  city: string;
  postal: string;
}

export interface SavedAddress extends UserAddress {
  id: string;
  label: string;
  isDefault?: boolean;
}

export interface UserNotificationPrefs {
  orderUpdates?: boolean;
  promoEmails?: boolean;
  reviewReminders?: boolean;
}

export interface UserPreferences {
  seed?: string;
  mode?: 'light' | 'dark' | 'system';
  lang?: 'id' | 'en';
  avatarColor?: string;
  avatarIcon?: string;
  bio?: string;
  notifications?: UserNotificationPrefs;
}

export interface SizePrices {
  s?: number;
  m?: number;
  l?: number;
}

export interface OrderItemSnapshot {
  productId: string | null;
  name: LocalizedText;
  price: number;
  qty: number;
  size: 's' | 'm' | 'l';
  image: string;
  note: string;
}

export interface RecipientInfo {
  name: string;
  phone: string;
  address: string;
  city: string;
  postal: string;
  note?: string;
}

export interface SenderInfo {
  name: string;
  anonymous: boolean;
}

export interface DeliveryInfo {
  method: 'regular' | 'express' | 'pickup';
  date: string;
  slot: string;
}

export interface PaymentInfo {
  method: 'bank' | 'ewallet' | 'qris' | 'card' | 'cod';
  channel: string;
  status: 'pending' | 'paid' | 'cod' | 'expired';
  expiresAt: number | null;
  paidAt: number | null;
  ref: string;
}

export interface CourierInfo {
  name: string;
  phone: string;
  vehicle: string;
  rating: string;
}

export interface TrackingInfo {
  resi: string;
  courier: CourierInfo;
  displayEtaAt: number | null;
  deliveredAt: number | null;
  currentNote: LocalizedText;
  currentLocation: LocalizedText;
  lastUpdateAt: number;
}

export interface TrackingLogEntry {
  status: string;
  note: LocalizedText;
  location: LocalizedText;
  at: number;
}

export interface TrackingScheduleItem {
  offsetMs: number;
  status: string;
  done: boolean;
  note: LocalizedText;
  location: LocalizedText;
  at: number;
}

export interface TimelineEntry {
  status: string;
  at: number;
  note?: string;
}

export const users = pgTable('users', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  phone: text('phone').notNull().default(''),
  passwordHash: text('password_hash').notNull(),
  role: text('role').notNull().default('customer'),
  address: jsonb('address').$type<UserAddress | null>().default(null),
  addresses: jsonb('addresses').$type<SavedAddress[]>().notNull().default([]),
  preferences: jsonb('preferences').$type<UserPreferences>().notNull().default({}),
  createdAt: bigint('created_at', { mode: 'number' }).notNull(),
});

export const sessions = pgTable(
  'sessions',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: bigint('expires_at', { mode: 'number' }).notNull(),
    createdAt: bigint('created_at', { mode: 'number' }).notNull(),
  },
  (table) => [index('sessions_user_idx').on(table.userId)]
);

export const rateLimits = pgTable('rate_limits', {
  key: text('key').primaryKey(),
  count: integer('count').notNull().default(0),
  resetAt: bigint('reset_at', { mode: 'number' }).notNull(),
});

export const products = pgTable('products', {
  id: text('id').primaryKey(),
  sku: text('sku').notNull(),
  feeling: text('feeling').notNull(),
  type: text('type').notNull(),
  price: integer('price').notNull(),
  compareAt: integer('compare_at').notNull().default(0),
  sizePrices: jsonb('size_prices').$type<SizePrices | null>().default(null),
  stock: integer('stock').notNull().default(0),
  sold: integer('sold').notNull().default(0),
  hue: jsonb('hue').$type<[number, number]>().notNull(),
  petals: integer('petals').notNull().default(6),
  badges: jsonb('badges').$type<string[]>().notNull().default([]),
  dimensions: text('dimensions').notNull().default(''),
  name: jsonb('name').$type<LocalizedText>().notNull(),
  flowers: jsonb('flowers').$type<LocalizedText>().notNull(),
  meaning: jsonb('meaning').$type<LocalizedText>().notNull(),
  desc: jsonb('desc').$type<LocalizedText>().notNull(),
  careTips: jsonb('care_tips').$type<LocalizedText>().notNull(),
  image: text('image').notNull().default(''),
  images: jsonb('images').$type<string[]>().notNull().default([]),
  active: boolean('active').notNull().default(true),
  createdAt: bigint('created_at', { mode: 'number' }).notNull(),
});

export const cartItems = pgTable(
  'cart_items',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    productId: text('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    size: text('size').notNull().default('m'),
    qty: integer('qty').notNull().default(1),
    note: text('note').notNull().default(''),
    addedAt: bigint('added_at', { mode: 'number' }).notNull(),
  },
  (table) => [index('cart_user_idx').on(table.userId)]
);

export const wishlists = pgTable(
  'wishlists',
  {
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    productId: text('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    createdAt: bigint('created_at', { mode: 'number' }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.productId] })]
);

export const coupons = pgTable('coupons', {
  code: text('code').primaryKey(),
  type: text('type').notNull().default('percent'),
  value: integer('value').notNull().default(0),
  min: integer('min').notNull().default(0),
  active: boolean('active').notNull().default(true),
  label: jsonb('label').$type<LocalizedText>().notNull(),
});

export const orders = pgTable(
  'orders',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').references(() => users.id, { onDelete: 'set null' }),
    resi: text('resi').notNull().unique(),
    idempotencyKey: text('idempotency_key'),
    subtotal: integer('subtotal').notNull(),
    shipping: integer('shipping').notNull(),
    discount: integer('discount').notNull().default(0),
    total: integer('total').notNull(),
    coupon: text('coupon'),
    recipient: jsonb('recipient').$type<RecipientInfo>().notNull(),
    sender: jsonb('sender').$type<SenderInfo>().notNull(),
    cardMessage: text('card_message').notNull().default(''),
    delivery: jsonb('delivery').$type<DeliveryInfo>().notNull(),
    payment: jsonb('payment').$type<PaymentInfo>().notNull(),
    tracking: jsonb('tracking').$type<TrackingInfo>().notNull(),
    trackingLogs: jsonb('tracking_logs').$type<TrackingLogEntry[]>().notNull().default([]),
    trackingSchedule: jsonb('tracking_schedule').$type<TrackingScheduleItem[]>().notNull().default([]),
    timeline: jsonb('timeline').$type<TimelineEntry[]>().notNull().default([]),
    manualHold: boolean('manual_hold').notNull().default(false),
    seeded: boolean('seeded').notNull().default(false),
    status: text('status').notNull(),
    createdAt: bigint('created_at', { mode: 'number' }).notNull(),
  },
  (table) => [
    index('orders_user_idx').on(table.userId),
    uniqueIndex('orders_user_idempotency_idx')
      .on(table.userId, table.idempotencyKey)
      .where(sql`${table.idempotencyKey} is not null`),
  ]
);

export const orderItems = pgTable(
  'order_items',
  {
    id: text('id').primaryKey(),
    orderId: text('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    productId: text('product_id').references(() => products.id, { onDelete: 'set null' }),
    name: jsonb('name').$type<LocalizedText>().notNull(),
    price: integer('price').notNull(),
    qty: integer('qty').notNull(),
    size: text('size').notNull(),
    image: text('image').notNull().default(''),
    note: text('note').notNull().default(''),
  },
  (table) => [index('order_items_order_idx').on(table.orderId)]
);

export const reviews = pgTable(
  'reviews',
  {
    id: text('id').primaryKey(),
    productId: text('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    userId: text('user_id').references(() => users.id, { onDelete: 'set null' }),
    userName: text('user_name').notNull(),
    rating: integer('rating').notNull(),
    title: jsonb('title').$type<LocalizedText>().notNull(),
    text: jsonb('text').$type<LocalizedText>().notNull(),
    helpful: integer('helpful').notNull().default(0),
    verified: boolean('verified').notNull().default(false),
    createdAt: bigint('created_at', { mode: 'number' }).notNull(),
  },
  (table) => [index('reviews_product_idx').on(table.productId)]
);

export const reviewHelpfulVotes = pgTable(
  'review_helpful_votes',
  {
    reviewId: text('review_id')
      .notNull()
      .references(() => reviews.id, { onDelete: 'cascade' }),
    voterKey: text('voter_key').notNull(),
  },
  (table) => [primaryKey({ columns: [table.reviewId, table.voterKey] })]
);

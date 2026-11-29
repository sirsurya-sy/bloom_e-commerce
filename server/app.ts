import { Hono } from 'hono';
import { cors } from 'hono/cors';
import type { BloomDb } from './db/types.js';
import { jsonError } from './lib/errors.js';
import type { StorageAdapter } from './lib/storage.js';
import {
  createSessionMiddleware,
  type AppBindings,
  type AppConfig,
} from './middleware/session.js';
import { createAdminRoutes } from './routes/admin.js';
import { createAuthRoutes } from './routes/auth.js';
import { createBootstrapRoutes } from './routes/bootstrap.js';
import { createCartRoutes } from './routes/cart.js';
import { createCouponRoutes } from './routes/coupons.js';
import { createOrderRoutes, createTrackingRoutes } from './routes/orders.js';
import { createProductRoutes } from './routes/products.js';
import { createReviewRoutes } from './routes/reviews.js';
import { createWishlistRoutes } from './routes/wishlist.js';

export interface CreateAppDeps {
  db: BloomDb;
  storage: StorageAdapter;
  config?: AppConfig;
}

export function createApiApp(deps: CreateAppDeps) {
  const app = new Hono<AppBindings>().basePath('/api');
  const allowedOrigins = new Set(
    (deps.config?.allowedOrigins ?? []).map((o) => o.trim()).filter(Boolean)
  );

  app.use('*', async (c, next) => {
    c.set('db', deps.db);
    c.set('storage', deps.storage);
    c.set('config', deps.config ?? {});
    await next();
    c.header('X-Content-Type-Options', 'nosniff');
    c.header('X-Frame-Options', 'DENY');
    c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
    c.header('Cache-Control', 'no-store');
  });

  app.use(
    '*',
    cors({
      origin: (origin, c) => {
        if (!origin) return '';
        try {
          if (origin === new URL(c.req.url).origin) return origin;
        } catch {}
        if (allowedOrigins.has(origin)) return origin;
        return '';
      },
      credentials: true,
      allowMethods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
      allowHeaders: ['Content-Type', 'Idempotency-Key'],
    })
  );

  app.use('*', createSessionMiddleware());

  app.get('/health', (c) => c.json({ ok: true, timestamp: Date.now() }));
  app.route('/bootstrap', createBootstrapRoutes());
  app.route('/auth', createAuthRoutes());
  app.route('/products', createProductRoutes());
  app.route('/cart', createCartRoutes());
  app.route('/wishlist', createWishlistRoutes());
  app.route('/coupons', createCouponRoutes());
  app.route('/orders', createOrderRoutes());
  app.route('/tracking', createTrackingRoutes());
  app.route('/reviews', createReviewRoutes());
  app.route('/admin', createAdminRoutes());

  app.notFound((c) => jsonError(c, 404, 'NOT_FOUND', 'API endpoint not found'));

  app.onError((err, c) => {
    console.error('[bloom-api] Unhandled error:', err);
    return jsonError(c, 500, 'INTERNAL_ERROR', 'An unexpected server error occurred');
  });

  return app;
}

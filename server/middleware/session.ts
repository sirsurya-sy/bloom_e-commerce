import { and, eq, gt } from 'drizzle-orm';
import type { MiddlewareHandler } from 'hono';
import { getCookie } from 'hono/cookie';
import { sessions, users } from '../db/schema.js';
import type { BloomDb } from '../db/types.js';
import { hashToken, SESSION_COOKIE_NAME, toSafeUser, type SafeUser } from '../lib/auth.js';
import { jsonError } from '../lib/errors.js';
import type { StorageAdapter } from '../lib/storage.js';

export interface AppConfig {
  allowedOrigins?: string[];
  trustProxy?: boolean;
}

export interface AppBindings {
  Variables: {
    db: BloomDb;
    storage: StorageAdapter;
    config: AppConfig;
    user: SafeUser | null;
    sessionId: string | null;
  };
}

export function createSessionMiddleware(): MiddlewareHandler<AppBindings> {
  return async (c, next) => {
    const token = getCookie(c, SESSION_COOKIE_NAME);
    if (!token || token.length < 32) {
      c.set('user', null);
      c.set('sessionId', null);
      return next();
    }

    const db = c.get('db');
    const tokenHash = hashToken(token);
    const now = Date.now();
    const rows = await db
      .select({
        sessionId: sessions.id,
        user: users,
      })
      .from(sessions)
      .innerJoin(users, eq(sessions.userId, users.id))
      .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, now)))
      .limit(1);

    if (rows.length === 0) {
      c.set('user', null);
      c.set('sessionId', null);
      return next();
    }

    c.set('user', toSafeUser(rows[0].user));
    c.set('sessionId', rows[0].sessionId);
    return next();
  };
}

export const requireAuth: MiddlewareHandler<AppBindings> = async (c, next) => {
  if (!c.get('user')) {
    return jsonError(c, 401, 'UNAUTHORIZED', 'Authentication is required');
  }
  return next();
};

export const requireAdmin: MiddlewareHandler<AppBindings> = async (c, next) => {
  const user = c.get('user');
  if (!user) {
    return jsonError(c, 401, 'UNAUTHORIZED', 'Authentication is required');
  }
  if (user.role !== 'admin') {
    return jsonError(c, 403, 'FORBIDDEN', 'Admin access is required');
  }
  return next();
};

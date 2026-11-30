import crypto from 'node:crypto';
import type { Context } from 'hono';
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import type { SavedAddress, UserAddress, UserPreferences } from '../db/schema.js';

export const SESSION_COOKIE_NAME = 'bloom_session';
export const ANON_COOKIE_NAME = 'bloom_anon';
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export interface SafeUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: 'customer' | 'admin';
  address: UserAddress | null;
  addresses: SavedAddress[];
  preferences: UserPreferences;
  createdAt: number;
}

export function uid(prefix = ''): string {
  return prefix + Date.now().toString(36) + crypto.randomBytes(4).toString('hex');
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hex] = parts;
  const actual = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hex, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function isHttpsRequest(c: Context): boolean {
  const proto = c.req.header('x-forwarded-proto');
  if (proto) return proto.split(',')[0].trim().toLowerCase() === 'https';
  try {
    return new URL(c.req.url).protocol === 'https:';
  } catch {
    return process.env.NODE_ENV === 'production';
  }
}

export function setSessionCookie(c: Context, token: string, remember = true) {
  setCookie(c, SESSION_COOKIE_NAME, token, {
    path: '/',
    httpOnly: true,
    sameSite: 'Lax',
    secure: isHttpsRequest(c),
    ...(remember ? { maxAge: Math.floor(SESSION_TTL_MS / 1000) } : {}),
  });
}

export function clearSessionCookie(c: Context) {
  deleteCookie(c, SESSION_COOKIE_NAME, {
    path: '/',
    httpOnly: true,
    sameSite: 'Lax',
    secure: isHttpsRequest(c),
  });
}

export function getOrCreateVoterKey(c: Context, userId: string | null): string {
  if (userId) return `user:${userId}`;
  let anon = getCookie(c, ANON_COOKIE_NAME);
  if (!anon || anon.length < 16) {
    anon = crypto.randomBytes(16).toString('hex');
    setCookie(c, ANON_COOKIE_NAME, anon, {
      path: '/',
      httpOnly: true,
      sameSite: 'Lax',
      secure: isHttpsRequest(c),
      maxAge: 365 * 24 * 60 * 60,
    });
  }
  return `anon:${anon}`;
}

export function toSafeUser(row: {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  address: UserAddress | null;
  addresses?: SavedAddress[] | null;
  preferences?: UserPreferences | null;
  createdAt: number;
}): SafeUser {
  const rawAddresses = Array.isArray(row.addresses) ? row.addresses : [];
  const addresses: SavedAddress[] =
    rawAddresses.length > 0
      ? rawAddresses
      : row.address
        ? [{ id: 'addr_default', label: 'Utama', isDefault: true, ...row.address }]
        : [];
  const defaultAddr = addresses.find((a) => a.isDefault) || addresses[0] || null;
  const legacyAddress: UserAddress | null =
    row.address ??
    (defaultAddr
      ? {
          name: defaultAddr.name,
          phone: defaultAddr.phone,
          address: defaultAddr.address,
          city: defaultAddr.city,
          postal: defaultAddr.postal,
        }
      : null);

  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    role: row.role === 'admin' ? 'admin' : 'customer',
    address: legacyAddress,
    addresses,
    preferences: row.preferences ?? {},
    createdAt: row.createdAt,
  };
}

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApiApp } from '../server/app.js';
import { createLocalPgliteDb, type LocalDbHandle } from '../server/db/local.js';
import { seedDatabase } from '../server/db/seed.js';
import { orderItems, orders, products, reviews } from '../server/db/schema.js';
import type { StorageAdapter } from '../server/lib/storage.js';
import { eq } from 'drizzle-orm';

function extractCookies(res: Response): string {
  const headers = res.headers as unknown as { getSetCookie?: () => string[] };
  const list = typeof headers.getSetCookie === 'function' ? headers.getSetCookie() : [];
  if (list.length > 0) {
    return list.map((c) => c.split(';')[0]).join('; ');
  }
  const single = res.headers.get('set-cookie');
  return single ? single.split(';')[0] : '';
}

function mergeCookies(existing: string, res: Response): string {
  const map = new Map<string, string>();
  for (const part of existing.split(';').map((s) => s.trim()).filter(Boolean)) {
    const eqIdx = part.indexOf('=');
    if (eqIdx > 0) map.set(part.slice(0, eqIdx), part.slice(eqIdx + 1));
  }
  const fresh = extractCookies(res);
  for (const part of fresh.split(';').map((s) => s.trim()).filter(Boolean)) {
    const eqIdx = part.indexOf('=');
    if (eqIdx > 0) {
      const k = part.slice(0, eqIdx);
      const v = part.slice(eqIdx + 1);
      if (v) map.set(k, v);
      else map.delete(k);
    }
  }
  return [...map.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
}

describe('BLOOM API integration tests', () => {
  let dbHandle: LocalDbHandle;
  let app: ReturnType<typeof createApiApp>;

  const fakeStorage: StorageAdapter = {
    async uploadImage({ mime }) {
      const ext = mime === 'image/png' ? 'png' : 'jpg';
      return { url: `https://blob.example.test/products/uploaded.${ext}` };
    },
  };

  async function req(
    path: string,
    init: RequestInit & { cookie?: string; json?: unknown } = {}
  ) {
    const headers = new Headers(init.headers);
    if (init.cookie) headers.set('cookie', init.cookie);
    let body = init.body;
    if (init.json !== undefined) {
      headers.set('content-type', 'application/json');
      body = JSON.stringify(init.json);
    }
    return app.request(`http://localhost${path}`, { ...init, headers, body });
  }

  beforeAll(async () => {
    dbHandle = await createLocalPgliteDb();
    await seedDatabase(dbHandle.db, {
      adminEmail: 'admin@bloom.id',
      adminPassword: 'admin-secret-password',
      includeSampleOrders: true,
    });
    app = createApiApp({ db: dbHandle.db, storage: fakeStorage });
  });

  afterAll(async () => {
    await dbHandle.close();
  });

  it('serves health and bootstrap catalog cleanly', async () => {
    const healthRes = await req('/api/health');
    expect(healthRes.status).toBe(200);
    expect((await healthRes.json()).ok).toBe(true);

    const bootRes = await req('/api/bootstrap');
    expect(bootRes.status).toBe(200);
    const boot = await bootRes.json();
    expect(boot.user).toBeNull();
    expect(boot.products).toHaveLength(14);
    expect(boot.cart).toEqual([]);
    expect(boot.wishlist).toEqual([]);
    expect(boot.reviewStats.p01.count).toBe(3);
  });

  it('filters and paginates products cleanly without leaking internal fields', async () => {
    const res = await req('/api/products?feeling=love&sort=price_asc&page=1&pageSize=2');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data).toHaveLength(2);
    expect(body.pagination.totalItems).toBe(3);
    expect(body.data[0].price).toBeLessThanOrEqual(body.data[1].price);

    const detailRes = await req('/api/products/p01');
    expect(detailRes.status).toBe(200);
    const detail = await detailRes.json();
    expect(detail.product.id).toBe('p01');
    expect(detail.reviews.length).toBeGreaterThan(0);
    expect(detail.reviews[0].userId).toBeUndefined();
  });

  it('registers, prevents role escalation, logs in, and logs out safely', async () => {
    const regRes = await req('/api/auth/register', {
      method: 'POST',
      json: {
        name: 'Sinta Dewi',
        email: 'Sinta@Example.com',
        phone: '081234567890',
        password: 'password123',
        role: 'admin',
      },
    });
    expect(regRes.status).toBe(201);
    const regBody = await regRes.json();
    expect(regBody.user.email).toBe('sinta@example.com');
    expect(regBody.user.role).toBe('customer');
    expect(regBody.user.passwordHash).toBeUndefined();

    const cookie = mergeCookies('', regRes);
    expect(cookie).toContain('bloom_session=');

    const dupRes = await req('/api/auth/register', {
      method: 'POST',
      json: { name: 'Dup', email: 'sinta@example.com', phone: '0812', password: 'password123' },
    });
    expect(dupRes.status).toBe(409);

    const logoutRes = await req('/api/auth/logout', { method: 'POST', cookie });
    expect(logoutRes.status).toBe(200);
    const clearedCookie = mergeCookies(cookie, logoutRes);

    const meAfterLogout = await req('/api/auth/me', { cookie: clearedCookie });
    expect((await meAfterLogout.json()).user).toBeNull();
  });

  it('isolates cart and wishlist per user and rejects out-of-stock additions', async () => {
    const unauthCart = await req('/api/cart', {
      method: 'POST',
      json: { productId: 'p01', size: 'm', qty: 1 },
    });
    expect(unauthCart.status).toBe(401);

    const loginA = await req('/api/auth/login', {
      method: 'POST',
      json: { email: 'sinta@example.com', password: 'password123' },
    });
    const cookieA = mergeCookies('', loginA);

    const outRes = await req('/api/cart', {
      method: 'POST',
      cookie: cookieA,
      json: { productId: 'p14', size: 'm', qty: 1 },
    });
    expect(outRes.status).toBe(409);

    const addRes = await req('/api/cart', {
      method: 'POST',
      cookie: cookieA,
      json: { productId: 'p01', size: 'l', qty: 2 },
    });
    expect(addRes.status).toBe(201);
    const cartA = await addRes.json();
    expect(cartA.lines).toHaveLength(1);
    const lineId = cartA.lines[0].id;

    const regB = await req('/api/auth/register', {
      method: 'POST',
      json: { name: 'Budi', email: 'budi@example.com', phone: '0812999', password: 'password123' },
    });
    const cookieB = mergeCookies('', regB);

    const crossDelete = await req(`/api/cart/${lineId}`, {
      method: 'DELETE',
      cookie: cookieB,
    });
    expect(crossDelete.status).toBe(404);

    const wishRes = await req('/api/wishlist/p01', { method: 'POST', cookie: cookieA });
    expect((await wishRes.json()).added).toBe(true);
  });

  it('creates order atomically, enforces idempotency, rolls back on stock exhaustion, and supports cancel restock', async () => {
    const loginA = await req('/api/auth/login', {
      method: 'POST',
      json: { email: 'sinta@example.com', password: 'password123' },
    });
    const cookieA = mergeCookies('', loginA);

    const prodBefore = (
      await dbHandle.db.select().from(products).where(eq(products.id, 'p01'))
    )[0];

    const badCouponRes = await req('/api/orders', {
      method: 'POST',
      cookie: cookieA,
      json: {
        recipient: { name: 'Rina', phone: '081234', address: 'Jl. Mawar 1', city: 'Jakarta', postal: '12345' },
        delivery: { method: 'regular', date: '2026-12-01', slot: '09-12' },
        payment: { method: 'bank' },
        coupon: 'DOESNOTEXIST',
      },
    });
    expect(badCouponRes.status).toBe(422);

    const idemKey = 'checkout-attempt-1';
    const orderPayload = {
      recipient: { name: 'Rina', phone: '0812345678', address: 'Jl. Mawar 1', city: 'Jakarta', postal: '12345' },
      delivery: { method: 'express', date: '2026-12-01', slot: '13-16' },
      payment: { method: 'bank' },
      coupon: 'BLOOM10',
    };

    const createRes = await req('/api/orders', {
      method: 'POST',
      cookie: cookieA,
      headers: { 'Idempotency-Key': idemKey },
      json: orderPayload,
    });
    expect(createRes.status).toBe(201);
    const { order } = await createRes.json();
    // p01 base 385_000 + L (+150_000) = 535_000 * 2 = 1_070_000; 10% off = 107_000; express = 45_000 -> total 1_008_000
    expect(order.subtotal).toBe(1070000);
    expect(order.discount).toBe(107000);
    expect(order.shipping).toBe(45000);
    expect(order.total).toBe(1008000);

    const replayRes = await req('/api/orders', {
      method: 'POST',
      cookie: cookieA,
      headers: { 'Idempotency-Key': idemKey },
      json: orderPayload,
    });
    expect(replayRes.status).toBe(200);
    expect((await replayRes.json()).order.id).toBe(order.id);

    const prodAfterOrder = (
      await dbHandle.db.select().from(products).where(eq(products.id, 'p01'))
    )[0];
    expect(prodAfterOrder.stock).toBe(prodBefore.stock - 2);

    // Public tracking masks PII while owner sees full details
    const pubTrack = await req(`/api/tracking/${order.resi}`);
    const pubBody = await pubTrack.json();
    expect(pubBody.redacted).toBe(true);
    expect(pubBody.order.recipient.phone).toContain('****');
    expect(pubBody.order.recipient.address).toBe('Jakarta');

    const ownerTrack = await req(`/api/tracking/${order.resi}`, { cookie: cookieA });
    const ownerBody = await ownerTrack.json();
    expect(ownerBody.redacted).toBe(false);
    expect(ownerBody.order.recipient.address).toBe('Jl. Mawar 1');

    // Another customer cannot pay or cancel Sinta's order
    const loginB = await req('/api/auth/login', {
      method: 'POST',
      json: { email: 'budi@example.com', password: 'password123' },
    });
    const cookieB = mergeCookies('', loginB);
    const forbidPay = await req(`/api/orders/${order.id}/pay`, { method: 'POST', cookie: cookieB });
    expect(forbidPay.status).toBe(403);

    // Cancel restores stock
    const cancelRes = await req(`/api/orders/${order.id}/cancel`, { method: 'POST', cookie: cookieA });
    expect(cancelRes.status).toBe(200);
    expect((await cancelRes.json()).order.status).toBe('cancelled');

    const prodAfterCancel = (
      await dbHandle.db.select().from(products).where(eq(products.id, 'p01'))
    )[0];
    expect(prodAfterCancel.stock).toBe(prodBefore.stock);
  });

  it('enforces admin RBAC, admin CRUD, and upload magic-byte verification', async () => {
    const loginCustomer = await req('/api/auth/login', {
      method: 'POST',
      json: { email: 'sinta@example.com', password: 'password123' },
    });
    const customerCookie = mergeCookies('', loginCustomer);

    const denied = await req('/api/admin/overview', { cookie: customerCookie });
    expect(denied.status).toBe(403);

    const loginAdmin = await req('/api/auth/login', {
      method: 'POST',
      json: { email: 'admin@bloom.id', password: 'admin-secret-password' },
    });
    expect(loginAdmin.status).toBe(200);
    const adminCookie = mergeCookies('', loginAdmin);

    const overviewRes = await req('/api/admin/overview', { cookie: adminCookie });
    expect(overviewRes.status).toBe(200);
    const ov = await overviewRes.json();
    expect(ov.users.every((u: Record<string, unknown>) => u.passwordHash === undefined)).toBe(true);

    const newProdRes = await req('/api/admin/products', {
      method: 'POST',
      cookie: adminCookie,
      json: {
        name: { id: 'Buket Melati', en: 'Jasmine Bouquet' },
        flowers: { id: 'Melati putih segar', en: 'Fresh white jasmine' },
        meaning: { id: 'Ketulusan', en: 'Sincerity' },
        desc: { id: 'Rangkaian melati harum', en: 'Fragrant jasmine bouquet' },
        feeling: 'care',
        type: 'bouquet',
        price: 250000,
        stock: 10,
      },
    });
    expect(newProdRes.status).toBe(201);
    const createdProd = (await newProdRes.json()).product;

    const delProdRes = await req(`/api/admin/products/${createdProd.id}`, {
      method: 'DELETE',
      cookie: adminCookie,
    });
    expect(delProdRes.status).toBe(200);

    // Upload fake JPEG should be rejected by magic-byte check
    const badForm = new FormData();
    badForm.append('file', new File([Buffer.from('not-a-real-jpeg')], 'fake.jpg', { type: 'image/jpeg' }));
    const badUpload = await req('/api/admin/upload', {
      method: 'POST',
      cookie: adminCookie,
      body: badForm,
    });
    expect(badUpload.status).toBe(422);

    // Valid JPEG header succeeds
    const validJpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1]);
    const goodForm = new FormData();
    goodForm.append('file', new File([validJpeg], 'photo.jpg', { type: 'image/jpeg' }));
    const goodUpload = await req('/api/admin/upload', {
      method: 'POST',
      cookie: adminCookie,
      body: goodForm,
    });
    expect(goodUpload.status).toBe(201);
    expect((await goodUpload.json()).url).toContain('uploaded.jpg');
  });

  it('tracks verified buyer reviews and prevents duplicate reviews per user', async () => {
    const loginA = await req('/api/auth/login', {
      method: 'POST',
      json: { email: 'sinta@example.com', password: 'password123' },
    });
    const cookieA = mergeCookies('', loginA);

    // Create & mark order delivered as admin to earn verified badge
    await req('/api/cart', { method: 'POST', cookie: cookieA, json: { productId: 'p03', size: 'm', qty: 1 } });
    const ordRes = await req('/api/orders', {
      method: 'POST',
      cookie: cookieA,
      json: {
        recipient: { name: 'Rina', phone: '081234', address: 'Jl. Melati', city: 'Jakarta', postal: '12345' },
        delivery: { method: 'pickup', date: '2026-12-01', slot: '09-12' },
        payment: { method: 'cod' },
      },
    });
    const ord = (await ordRes.json()).order;
    await dbHandle.db.update(orders).set({ status: 'delivered' }).where(eq(orders.id, ord.id));

    const revRes = await req('/api/reviews', {
      method: 'POST',
      cookie: cookieA,
      json: {
        productId: 'p03',
        rating: 5,
        title: { id: 'Sangat cerah', en: 'Very bright' },
        text: { id: 'Bunga mataharinya segar sekali.', en: 'Sunflowers were super fresh.' },
      },
    });
    expect(revRes.status).toBe(201);
    const revBody = await revRes.json();
    expect(revBody.review.verified).toBe(true);

    const dupRev = await req('/api/reviews', {
      method: 'POST',
      cookie: cookieA,
      json: {
        productId: 'p03',
        rating: 4,
        title: { id: 'Ulang', en: 'Again' },
        text: { id: 'Duplikat', en: 'Duplicate' },
      },
    });
    expect(dupRev.status).toBe(409);
  });

  it('enforces rate limiting on repeated failed login attempts', async () => {
    let lastStatus = 0;
    for (let i = 0; i < 16; i++) {
      const r = await req('/api/auth/login', {
        method: 'POST',
        headers: { 'x-forwarded-for': '203.0.113.77' },
        json: { email: 'victim@example.com', password: 'wrongpassword' },
      });
      lastStatus = r.status;
    }
    expect(lastStatus).toBe(429);
  });

  it('rolls back entire order transaction when a second item lacks stock', async () => {
    const loginA = await req('/api/auth/login', {
      method: 'POST',
      json: { email: 'sinta@example.com', password: 'password123' },
    });
    const cookieA = mergeCookies('', loginA);

    const p02Before = (
      await dbHandle.db.select().from(products).where(eq(products.id, 'p02'))
    )[0];

    const failOrder = await req('/api/orders', {
      method: 'POST',
      cookie: cookieA,
      json: {
        recipient: { name: 'Rina', phone: '081234', address: 'Jl. Melati', city: 'Jakarta', postal: '12345' },
        delivery: { method: 'regular', date: '2026-12-01', slot: '09-12' },
        payment: { method: 'bank' },
        items: [
          { productId: 'p02', size: 'm', qty: 1 },
          { productId: 'p14', size: 'm', qty: 1 },
        ],
      },
    });
    expect(failOrder.status).toBe(409);

    const p02After = (
      await dbHandle.db.select().from(products).where(eq(products.id, 'p02'))
    )[0];
    expect(p02After.stock).toBe(p02Before.stock);
  });

  it('prevents admin from deleting or demoting self and toggles review helpfulness', async () => {
    const loginAdmin = await req('/api/auth/login', {
      method: 'POST',
      json: { email: 'admin@bloom.id', password: 'admin-secret-password' },
    });
    const adminCookie = mergeCookies('', loginAdmin);

    const selfDemote = await req('/api/admin/users/u_admin/role', {
      method: 'PATCH',
      cookie: adminCookie,
      json: { role: 'customer' },
    });
    expect(selfDemote.status).toBe(400);

    const selfDelete = await req('/api/admin/users/u_admin', {
      method: 'DELETE',
      cookie: adminCookie,
    });
    expect(selfDelete.status).toBe(400);

    const h1 = await req('/api/reviews/r1/helpful', { method: 'POST', cookie: adminCookie });
    expect(h1.status).toBe(200);
    const c1 = (await h1.json()).review.helpful;
    const h2 = await req('/api/reviews/r1/helpful', { method: 'POST', cookie: adminCookie });
    expect(h2.status).toBe(200);
    const c2 = (await h2.json()).review.helpful;
    expect(c2).toBe(c1 - 1);
  });

  it('supports customer dashboard, multi-addresses, personalization, review edits, session management, and safe account deletion', async () => {
    const unauthDash = await req('/api/auth/dashboard');
    expect(unauthDash.status).toBe(401);

    const regRes = await req('/api/auth/register', {
      method: 'POST',
      json: { name: 'Rani Putri', email: 'rani.dash@example.com', phone: '0812999888', password: 'password123' },
    });
    expect(regRes.status).toBe(201);
    const cookie1 = mergeCookies('', regRes);
    const userId = (await regRes.json()).user.id;

    // Second login creates a second active session
    const login2 = await req('/api/auth/login', {
      method: 'POST',
      json: { email: 'rani.dash@example.com', password: 'password123' },
    });
    expect(login2.status).toBe(200);
    const cookie2 = mergeCookies('', login2);

    // Save multi-address book and personalization preferences
    const profRes = await req('/api/auth/profile', {
      method: 'PATCH',
      cookie: cookie2,
      json: {
        addresses: [
          { label: 'Rumah', name: 'Rani Putri', phone: '0812999888', address: 'Jl. Mawar 10', city: 'Jakarta Selatan', postal: '12430', isDefault: true },
          { label: 'Kantor', name: 'Rani Office', phone: '0812999889', address: 'Jl. Sudirman 5', city: 'Jakarta Pusat', postal: '10220', isDefault: false },
        ],
        preferences: {
          seed: '#5B7F5E',
          mode: 'dark',
          lang: 'en',
          avatarColor: '#7A5BA6',
          avatarIcon: 'local_florist',
          bio: 'Suka bunga mawar dan lavender',
          notifications: { orderUpdates: true, promoEmails: true },
        },
      },
    });
    expect(profRes.status).toBe(200);
    const profBody = await profRes.json();
    expect(profBody.user.addresses).toHaveLength(2);
    expect(profBody.user.address?.city).toBe('Jakarta Selatan');
    expect(profBody.user.preferences.seed).toBe('#5B7F5E');
    expect(profBody.user.preferences.notifications.promoEmails).toBe(true);

    // Partial preferences update preserves existing keys
    const partialPref = await req('/api/auth/profile', {
      method: 'PATCH',
      cookie: cookie2,
      json: { preferences: { mode: 'light' } },
    });
    expect(partialPref.status).toBe(200);
    const partialUser = (await partialPref.json()).user;
    expect(partialUser.preferences.mode).toBe('light');
    expect(partialUser.preferences.seed).toBe('#5B7F5E');
    expect(partialUser.preferences.bio).toBe('Suka bunga mawar dan lavender');

    // Create a review, edit it, and verify dashboard shows it
    const revCreate = await req('/api/reviews', {
      method: 'POST',
      cookie: cookie2,
      json: {
        productId: 'p01',
        rating: 4,
        title: { id: 'Bagus', en: 'Nice' },
        text: { id: 'Rangkaiannya rapi', en: 'Neat bouquet' },
      },
    });
    expect(revCreate.status).toBe(201);
    const revId = (await revCreate.json()).review.id;

    const revEdit = await req(`/api/reviews/${revId}`, {
      method: 'PATCH',
      cookie: cookie2,
      json: { rating: 5, title: { id: 'Sangat Bagus', en: 'Great' } },
    });
    expect(revEdit.status).toBe(200);
    expect((await revEdit.json()).review.rating).toBe(5);

    // Create an active order -> blocks account deletion
    const ordRes = await req('/api/orders', {
      method: 'POST',
      cookie: cookie2,
      json: {
        recipient: { name: 'Rani', phone: '0812999', address: 'Jl. Mawar', city: 'Jakarta', postal: '12430' },
        delivery: { method: 'regular', date: '2026-12-01', slot: '09-12' },
        payment: { method: 'bank' },
        items: [{ productId: 'p01', size: 'm', qty: 1 }],
      },
    });
    expect(ordRes.status).toBe(201);
    const ordId = (await ordRes.json()).order.id;

    const dashRes = await req('/api/auth/dashboard', { cookie: cookie2 });
    expect(dashRes.status).toBe(200);
    const dash = await dashRes.json();
    expect(dash.stats.activeOrders).toBe(1);
    expect(dash.stats.reviewCount).toBe(1);
    expect(dash.sessions).toHaveLength(2);
    expect(dash.sessions.every((s: Record<string, unknown>) => !('tokenHash' in s))).toBe(true);
    expect(dash.activity.length).toBeGreaterThanOrEqual(3);

    // Revoke other sessions
    const revokeOthers = await req('/api/auth/sessions', { method: 'DELETE', cookie: cookie2 });
    expect(revokeOthers.status).toBe(200);
    const me1 = await req('/api/auth/me', { cookie: cookie1 });
    expect((await me1.json()).user).toBeNull();

    // Account delete fails with wrong password or active order
    const delWrongPass = await req('/api/auth/account', {
      method: 'DELETE',
      cookie: cookie2,
      json: { password: 'wrongpassword' },
    });
    expect(delWrongPass.status).toBe(400);

    const delBlocked = await req('/api/auth/account', {
      method: 'DELETE',
      cookie: cookie2,
      json: { password: 'password123' },
    });
    expect(delBlocked.status).toBe(409);

    // Cancel active order so account can be deleted
    const cancelRes = await req(`/api/orders/${ordId}/cancel`, { method: 'POST', cookie: cookie2 });
    expect(cancelRes.status).toBe(200);

    const delOk = await req('/api/auth/account', {
      method: 'DELETE',
      cookie: cookie2,
      json: { password: 'password123' },
    });
    expect(delOk.status).toBe(200);

    // Verify order & review are anonymized (userId: null) while user is gone
    const [anonOrder] = await dbHandle.db.select().from(orders).where(eq(orders.id, ordId));
    expect(anonOrder.userId).toBeNull();
    const [anonReview] = await dbHandle.db.select().from(reviews).where(eq(reviews.id, revId));
    expect(anonReview.userId).toBeNull();
    expect(anonReview.userName).toBe('Pelanggan Bloom');
    expect(userId).toBeTruthy();
  });

  it('migrates legacy .jpg paths on re-seed, accepts avatarColor reset/custom hex, and unlocks tracking samples after pay', async () => {
    const regRes = await req('/api/auth/register', {
      method: 'POST',
      json: { name: 'Mira', email: 'mira-regression@bloom.test', phone: '08123456', password: 'password123' },
    });
    expect(regRes.status).toBe(201);
    const cookie = extractCookies(regRes);

    // Custom hex & empty reset for avatarColor
    const avCustom = await req('/api/auth/profile', {
      method: 'PATCH',
      cookie,
      json: { preferences: { avatarColor: '#3B6BA5', avatarIcon: 'spa' } },
    });
    expect(avCustom.status).toBe(200);
    expect((await avCustom.json()).user.preferences.avatarColor).toBe('#3B6BA5');

    const avReset = await req('/api/auth/profile', {
      method: 'PATCH',
      cookie,
      json: { preferences: { avatarColor: '', avatarIcon: '' } },
    });
    expect(avReset.status).toBe(200);
    expect((await avReset.json()).user.preferences.avatarColor).toBe('');

    // Full order variables & tracking sample gating before/after pay
    const ordRes = await req('/api/orders', {
      method: 'POST',
      cookie,
      json: {
        recipient: { name: 'Dina', phone: '08123456', address: 'Jl. Melati', city: 'Bandung', postal: '40115', note: 'Titip satpam' },
        sender: { name: 'Raka', anonymous: true },
        delivery: { method: 'express', date: '2026-12-05', slot: '13-16' },
        payment: { method: 'ewallet', channel: 'GoPay' },
        items: [{ productId: 'p01', size: 'm', qty: 1, note: 'Pita cream' }],
      },
    });
    expect(ordRes.status).toBe(201);
    const { order } = await ordRes.json();
    expect(order.recipient.note).toBe('Titip satpam');
    expect(order.sender.anonymous).toBe(true);
    expect(order.delivery.slot).toBe('13-16');
    expect(order.payment.channel).toBe('GoPay');

    const sampleBefore = await (await req('/api/tracking/sample', { cookie })).json();
    expect(sampleBefore.samples.some((s: { id: string }) => s.id === order.id)).toBe(false);

    const payRes = await req(`/api/orders/${order.id}/pay`, { method: 'POST', cookie });
    expect(payRes.status).toBe(200);
    const sampleAfter = await (await req('/api/tracking/sample', { cookie })).json();
    expect(sampleAfter.samples.some((s: { id: string }) => s.id === order.id)).toBe(true);

    // Seed migration converts legacy .jpg references in products & order_items to _converted.webp
    await dbHandle.db
      .update(products)
      .set({ image: 'assets/products/p02.jpg', images: ['assets/products/p02.jpg'] })
      .where(eq(products.id, 'p02'));
    await dbHandle.db
      .update(orderItems)
      .set({ image: 'assets/products/p01.jpg' })
      .where(eq(orderItems.orderId, order.id));

    await seedDatabase(dbHandle.db);

    const [migratedProd] = await dbHandle.db.select().from(products).where(eq(products.id, 'p02'));
    expect(migratedProd.image).toBe('assets/products/p02_converted.webp');
    expect(migratedProd.images).toEqual(['assets/products/p02_converted.webp']);

    const [migratedItem] = await dbHandle.db.select().from(orderItems).where(eq(orderItems.orderId, order.id));
    expect(migratedItem.image).toBe('assets/products/p01_converted.webp');
  });

  it('allows customer to delete finished/cancelled order history and admin to delete any order with stock restock', async () => {
    const custReg = await req('/api/auth/register', {
      method: 'POST',
      json: { name: 'Rina', email: 'rina-del@bloom.test', phone: '08123456', password: 'password123' },
    });
    expect(custReg.status).toBe(201);
    const custCookie = extractCookies(custReg);

    const otherReg = await req('/api/auth/register', {
      method: 'POST',
      json: { name: 'Tono', email: 'tono-del@bloom.test', phone: '08123457', password: 'password123' },
    });
    expect(otherReg.status).toBe(201);
    const otherCookie = extractCookies(otherReg);

    const adminLogin = await req('/api/auth/login', {
      method: 'POST',
      json: { email: 'admin@bloom.id', password: 'admin-secret-password' },
    });
    expect(adminLogin.status).toBe(200);
    const adminCookie = extractCookies(adminLogin);

    // Customer creates an order (active -> awaiting_payment)
    const ord1Res = await req('/api/orders', {
      method: 'POST',
      cookie: custCookie,
      json: {
        recipient: { name: 'Rina', phone: '08123456', address: 'Jl. Kenanga 2', city: 'Jakarta', postal: '12110' },
        delivery: { method: 'regular', date: '2026-12-06', slot: '09-12' },
        payment: { method: 'bank' },
        items: [{ productId: 'p01', size: 'm', qty: 1 }],
      },
    });
    expect(ord1Res.status).toBe(201);
    const ord1Id = (await ord1Res.json()).order.id;

    // Customer cannot delete active order before cancelling/completing
    const delActive = await req(`/api/orders/${ord1Id}`, { method: 'DELETE', cookie: custCookie });
    expect(delActive.status).toBe(409);

    // Other user cannot delete someone else's order
    const delForbidden = await req(`/api/orders/${ord1Id}`, { method: 'DELETE', cookie: otherCookie });
    expect(delForbidden.status).toBe(403);

    // Cancel and then customer deletes own order history
    expect((await req(`/api/orders/${ord1Id}/cancel`, { method: 'POST', cookie: custCookie })).status).toBe(200);
    const delCustOk = await req(`/api/orders/${ord1Id}`, { method: 'DELETE', cookie: custCookie });
    expect(delCustOk.status).toBe(200);
    expect(await dbHandle.db.select().from(orders).where(eq(orders.id, ord1Id))).toHaveLength(0);
    expect(await dbHandle.db.select().from(orderItems).where(eq(orderItems.orderId, ord1Id))).toHaveLength(0);

    // Admin creates/deletes an active order cleanly and restocks its items
    const [beforeProd] = await dbHandle.db.select().from(products).where(eq(products.id, 'p02'));
    const ord2Res = await req('/api/orders', {
      method: 'POST',
      cookie: custCookie,
      json: {
        recipient: { name: 'Rina', phone: '08123456', address: 'Jl. Kenanga 2', city: 'Jakarta', postal: '12110' },
        delivery: { method: 'regular', date: '2026-12-06', slot: '09-12' },
        payment: { method: 'bank' },
        items: [{ productId: 'p02', size: 'm', qty: 2 }],
      },
    });
    expect(ord2Res.status).toBe(201);
    const ord2Id = (await ord2Res.json()).order.id;

    const delAdminOk = await req(`/api/admin/orders/${ord2Id}`, { method: 'DELETE', cookie: adminCookie });
    expect(delAdminOk.status).toBe(200);
    expect(await dbHandle.db.select().from(orders).where(eq(orders.id, ord2Id))).toHaveLength(0);
    const [afterProd] = await dbHandle.db.select().from(products).where(eq(products.id, 'p02'));
    expect(afterProd.stock).toBe(beforeProd.stock);
  });
});

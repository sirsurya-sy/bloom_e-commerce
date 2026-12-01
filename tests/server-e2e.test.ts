import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createLocalPgliteDb, type LocalDbHandle } from '../server/db/local.js';
import { seedDatabase } from '../server/db/seed.js';
import { createNodeFullstackApp } from '../server/fullstack.js';
import { createLocalDiskStorage } from '../server/lib/storage.js';

describe('Fullstack HTTP + Static Assets E2E', () => {
  let dbHandle: LocalDbHandle;
  let tempRoot: string;
  let app: ReturnType<typeof createNodeFullstackApp>;

  beforeAll(async () => {
    dbHandle = await createLocalPgliteDb();
    await seedDatabase(dbHandle.db, {
      adminEmail: 'admin@bloom.id',
      adminPassword: 'admin-e2e-password',
      includeSampleOrders: true,
    });
    tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'bloom-e2e-'));
    const uploadsDir = path.join(tempRoot, 'uploads');
    app = createNodeFullstackApp({
      db: dbHandle.db,
      storage: createLocalDiskStorage(uploadsDir),
      uploadsRoot: tempRoot,
      publicRoot: './public',
    });
  });

  afterAll(async () => {
    await dbHandle.close();
    await fs.rm(tempRoot, { recursive: true, force: true });
  });

  it('serves all 12 HTML pages and core static assets cleanly', async () => {
    const htmlPages = [
      '/',
      '/index.html',
      '/catalog.html',
      '/product.html',
      '/cart.html',
      '/checkout.html',
      '/payment.html',
      '/orders.html',
      '/account.html',
      '/tracking.html',
      '/wishlist.html',
      '/login.html',
      '/register.html',
      '/admin.html',
    ];
    for (const page of htmlPages) {
      const res = await app.request(`http://localhost${page}`);
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toContain('text/html');
    }

    const staticAssets = [
      '/css/tokens.css',
      '/css/base.css',
      '/css/home.css',
      '/css/styles.css',
      '/js/color-engine.js',
      '/js/i18n.js',
      '/js/store.js',
      '/js/ui.js',
      '/js/home.js',
      '/js/catalog.js',
      '/js/product.js',
      '/js/account.js',
      '/js/admin.js',
      '/js/motion.js',
      '/assets/products/p01_converted.webp',
      '/assets/featured/slide-1.webp',
    ];
    for (const asset of staticAssets) {
      const res = await app.request(`http://localhost${asset}`);
      expect(res.status).toBe(200);
    }
    const legacyJpgRes = await app.request('http://localhost/assets/products/p01.jpg');
    expect(legacyJpgRes.status).toBe(404);

    const loginHtml = await (await app.request('http://localhost/login.html')).text();
    expect(loginHtml).toContain('data-toggle-pass');
    expect(loginHtml).toContain('loginRemember');

    const paymentHtml = await (await app.request('http://localhost/payment.html')).text();
    expect(paymentHtml).toContain('downloadQrBtn');
    expect(paymentHtml).toContain('confirmPayBtn');

    const trackingHtml = await (await app.request('http://localhost/tracking.html')).text();
    expect(trackingHtml).toContain('trk.lockedTitle');

    const ordersHtml = await (await app.request('http://localhost/orders.html')).text();
    expect(ordersHtml).toContain('data-delete-order');
  });

  it('does not expose backend source or config files over HTTP', async () => {
    for (const sensitive of ['/package.json', '/SPEC.md', '/server/app.ts', '/.env.example', '/drizzle/0000_illegal_millenium_guard.sql']) {
      const res = await app.request(`http://localhost${sensitive}`);
      expect(res.status).toBe(404);
    }
  });

  it('completes local image upload and serves uploaded file from /uploads/*', async () => {
    const loginRes = await app.request('http://localhost/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'admin@bloom.id', password: 'admin-e2e-password' }),
    });
    expect(loginRes.status).toBe(200);
    const cookie = (loginRes.headers.get('set-cookie') || '').split(';')[0];

    const validJpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1]);
    const form = new FormData();
    form.append('file', new File([validJpeg], 'bouquet.jpg', { type: 'image/jpeg' }));

    const uploadRes = await app.request('http://localhost/api/admin/upload', {
      method: 'POST',
      headers: { cookie },
      body: form,
    });
    expect(uploadRes.status).toBe(201);
    const { url } = await uploadRes.json();
    expect(url).toMatch(/^\/uploads\/.+\.jpg$/);

    const fetchedImg = await app.request(`http://localhost${url}`);
    expect(fetchedImg.status).toBe(200);
    expect(Buffer.from(await fetchedImg.arrayBuffer())).toEqual(validJpeg);
  });
});

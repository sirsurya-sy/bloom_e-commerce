/**
 * BLOOM — Fullstack REST API + in-memory cache layer
 * Preferences (theme seed, mode, language) remain in localStorage under "bloom.prefs".
 * All domain data (products, auth sessions, cart, wishlist, orders, reviews, coupons)
 * lives in PostgreSQL via /api/* endpoints.
 */
window.Bloom = window.Bloom || {};
(function (B) {
  const P = 'bloom.';

  /* ---------------- Local UI Preferences Only ---------------- */
  const store = {
    get(key, fallback = null) {
      if (key !== 'prefs') return fallback;
      try {
        const raw = localStorage.getItem(P + 'prefs');
        return raw == null ? fallback : JSON.parse(raw);
      } catch (_) {
        return fallback;
      }
    },
    set(key, value) {
      if (key !== 'prefs') return false;
      try {
        localStorage.setItem(P + 'prefs', JSON.stringify(value));
        return true;
      } catch (_) {
        return false;
      }
    },
    remove(key) {
      if (key !== 'prefs') return;
      try { localStorage.removeItem(P + 'prefs'); } catch (_) {}
    },
  };

  // Clean up legacy prototype localStorage data keys while preserving bloom.prefs
  try {
    Object.keys(localStorage)
      .filter((k) => k.startsWith(P) && k !== 'bloom.prefs')
      .forEach((k) => localStorage.removeItem(k));
  } catch (_) {}

  B.store = store;

  /* ---------------- Formatters ---------------- */
  const locale = () => (B.i18n && B.i18n.lang() === 'en' ? 'en-US' : 'id-ID');
  B.fmt = {
    price: (n) => 'Rp' + Math.round(n || 0).toLocaleString('id-ID'),
    date: (ts) => new Date(ts).toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' }),
    dateLong: (ts) => new Date(ts).toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
    dateTime: (ts) => new Date(ts).toLocaleString(locale(), { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
    time: (ts) => new Date(ts).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' }),
    relative(ts) {
      const rtf = new Intl.RelativeTimeFormat(locale(), { numeric: 'auto' });
      const diff = (ts - Date.now()) / 1000;
      const units = [['year', 31536000], ['month', 2592000], ['week', 604800], ['day', 86400], ['hour', 3600], ['minute', 60]];
      for (const [u, s] of units) if (Math.abs(diff) >= s) return rtf.format(Math.round(diff / s), u);
      return rtf.format(Math.round(diff), 'second');
    },
  };

  /* ---------------- Constants ---------------- */
  const SIZES = [
    { id: 's', add: -50000, stems: { id: '± 7 tangkai', en: '± 7 stems' } },
    { id: 'm', add: 0, stems: { id: '± 12 tangkai', en: '± 12 stems' } },
    { id: 'l', add: 150000, stems: { id: '± 20 tangkai', en: '± 20 stems' } },
  ];
  const DELIVERY = [
    { id: 'regular', price: 25000, freeOver: 500000, icon: 'local_shipping', label: { id: 'Reguler (hari yang dipilih)', en: 'Regular (selected day)' }, eta: { id: 'Pilih slot waktu', en: 'Choose a time slot' } },
    { id: 'express', price: 45000, freeOver: 0, icon: 'bolt', label: { id: 'Express 3 Jam', en: '3-Hour Express' }, eta: { id: 'Tiba dalam 3 jam', en: 'Arrives within 3 hours' } },
    { id: 'pickup', price: 0, freeOver: 0, icon: 'storefront', label: { id: 'Ambil di Toko', en: 'Store Pickup' }, eta: { id: 'Bloom Studio, Jakarta', en: 'Bloom Studio, Jakarta' } },
  ];
  const PAYMENT_METHODS = [
    { id: 'bank', icon: 'account_balance', channels: ['BCA', 'Mandiri', 'BNI', 'BRI'] },
    { id: 'ewallet', icon: 'account_balance_wallet', channels: ['GoPay', 'OVO', 'DANA', 'ShopeePay'] },
    { id: 'qris', icon: 'qr_code_2', channels: ['QRIS'] },
    { id: 'card', icon: 'credit_card', channels: ['Visa', 'Mastercard', 'JCB'] },
    { id: 'cod', icon: 'payments', channels: ['COD'] },
  ];
  const FLOW = ['awaiting_payment', 'paid', 'processing', 'shipped', 'delivered'];
  const FEELINGS = ['love', 'gratitude', 'joy', 'care', 'celebration', 'sympathy'];
  const TYPES = ['bouquet', 'box', 'vase', 'basket'];
  const COURIERS = [
    { name: 'Bima Pratama', phone: '0812-8840-1920', vehicle: 'Bloom Chilled Van · B 1942 BLM', rating: '4.9' },
    { name: 'Rendi Wijaya', phone: '0813-7721-4055', vehicle: 'Bloom Express Van · B 2718 FLR', rating: '4.9' },
    { name: 'Dimas Anggara', phone: '0811-9450-3318', vehicle: 'Floral Cold-Box Motor · B 4810 BL', rating: '4.8' },
    { name: 'Arif Hidayat', phone: '0856-9120-6642', vehicle: 'Bloom Chilled Van · B 3507 BLM', rating: '5.0' },
  ];

  /* ---------------- In-Memory Hydrated State ---------------- */
  const state = {
    user: null,
    products: [],
    adminProducts: null,
    productMap: new Map(),
    reviewStats: {},
    featuredReviews: [],
    reviewsByProduct: new Map(),
    cartLines: [],
    wishlistIds: [],
    myOrders: [],
    ordersById: new Map(),
    adminOrders: [],
    adminCoupons: [],
    adminUsers: [],
    adminReviews: [],
    loadError: null,
  };

  function emit(key) {
    document.dispatchEvent(new CustomEvent('bloom:change', { detail: { key } }));
  }

  function rebuildProductIndex() {
    const map = new Map();
    for (const p of state.products) map.set(p.id, p);
    if (Array.isArray(state.adminProducts)) {
      for (const p of state.adminProducts) map.set(p.id, p);
    }
    state.productMap = map;
  }

  async function api(path, opts = {}) {
    const { json, headers: customHeaders, ...rest } = opts;
    const headers = new Headers(customHeaders || {});
    let body = rest.body;
    if (json !== undefined) {
      headers.set('Content-Type', 'application/json');
      body = JSON.stringify(json);
    }
    const res = await fetch(path, {
      credentials: 'include',
      ...rest,
      headers,
      body,
    });
    let data = null;
    try { data = await res.json(); } catch (_) {}
    if (!res.ok) {
      const err = new Error(data?.error?.message || `Request failed (${res.status})`);
      err.status = res.status;
      err.code = data?.error?.code || 'REQUEST_FAILED';
      err.details = data?.error?.details;
      err.data = data;
      throw err;
    }
    return data;
  }

  function syncUserPrefsToClient(user) {
    if (!user || !user.preferences) return;
    const up = user.preferences;
    const local = store.get('prefs', {}) || {};
    let themeChanged = false;
    const next = { ...local };
    if (up.seed && up.seed !== local.seed) {
      next.seed = up.seed;
      themeChanged = true;
    }
    if (up.mode && up.mode !== local.mode) {
      next.mode = up.mode;
      themeChanged = true;
    }
    if (up.lang && up.lang !== local.lang) {
      next.lang = up.lang;
    }
    if (themeChanged || (up.lang && up.lang !== local.lang)) {
      store.set('prefs', next);
    }
    if (themeChanged && window.M3ColorEngine) {
      window.M3ColorEngine.apply(next.seed || window.M3ColorEngine.DEFAULT_SEED, window.M3ColorEngine.resolveMode(next.mode));
    }
    if (up.lang && B.i18n && B.i18n.lang() !== up.lang) {
      B.i18n.setLang(up.lang, { silentSync: true });
    }
  }

  function applyBootstrap(data) {
    state.user = data.user || null;
    state.products = Array.isArray(data.products) ? data.products : [];
    state.reviewStats = data.reviewStats || {};
    state.featuredReviews = Array.isArray(data.featuredReviews) ? data.featuredReviews : [];
    state.cartLines = Array.isArray(data.cart) ? data.cart : [];
    state.wishlistIds = Array.isArray(data.wishlist) ? data.wishlist : [];
    state.loadError = null;
    rebuildProductIndex();
    syncUserPrefsToClient(state.user);
  }

  async function refreshBootstrap() {
    try {
      const data = await api('/api/bootstrap');
      applyBootstrap(data);
      return data;
    } catch (err) {
      state.loadError = err;
      console.error('[Bloom] Bootstrap failed:', err);
      return null;
    }
  }

  const ready = refreshBootstrap();

  /* ---------------- Products ---------------- */
  const products = {
    all(opts = {}) {
      if (opts.all && Array.isArray(state.adminProducts)) return state.adminProducts.slice();
      return state.products.slice();
    },
    get(id) {
      return state.productMap.get(id) || null;
    },
    async fetchDetail(id) {
      const data = await api(`/api/products/${encodeURIComponent(id)}`);
      if (data.product) {
        state.productMap.set(data.product.id, data.product);
      }
      if (data.stats) state.reviewStats[id] = data.stats;
      if (Array.isArray(data.reviews)) state.reviewsByProduct.set(id, data.reviews);
      return data;
    },
    async save(p) {
      const isEdit = !!p.id && state.productMap.has(p.id);
      const data = isEdit
        ? await api(`/api/admin/products/${encodeURIComponent(p.id)}`, { method: 'PATCH', json: p })
        : await api('/api/admin/products', { method: 'POST', json: p });
      const saved = data.product;
      if (Array.isArray(state.adminProducts)) {
        const idx = state.adminProducts.findIndex((x) => x.id === saved.id);
        if (idx >= 0) state.adminProducts[idx] = saved;
        else state.adminProducts.unshift(saved);
      }
      const pIdx = state.products.findIndex((x) => x.id === saved.id);
      if (saved.active !== false) {
        if (pIdx >= 0) state.products[pIdx] = saved;
        else state.products.unshift(saved);
      } else if (pIdx >= 0) {
        state.products.splice(pIdx, 1);
      }
      rebuildProductIndex();
      emit('products');
      return saved;
    },
    async remove(id) {
      await api(`/api/admin/products/${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (Array.isArray(state.adminProducts)) {
        state.adminProducts = state.adminProducts.filter((p) => p.id !== id);
      }
      state.products = state.products.filter((p) => p.id !== id);
      rebuildProductIndex();
      emit('products');
    },
    async uploadImage(file) {
      const form = new FormData();
      form.append('file', file);
      return api('/api/admin/upload', { method: 'POST', body: form });
    },
    search(q) {
      q = String(q || '').trim().toLowerCase();
      if (!q) return [];
      const t = B.t;
      return products.all().filter((p) => {
        const hay = [
          p.sku || '', p.name?.id || '', p.name?.en || '', p.flowers?.id || '', p.flowers?.en || '',
          p.meaning?.id || '', p.meaning?.en || '', p.desc?.id || '', p.desc?.en || '',
          t('feeling.' + p.feeling), t('type.' + p.type), p.feeling, p.type,
        ].join(' ').toLowerCase();
        return q.split(/\s+/).every((w) => hay.includes(w));
      });
    },
    priceFor(p, sizeId) {
      if (p && p.sizePrices && Number(p.sizePrices[sizeId]) > 0) return Number(p.sizePrices[sizeId]);
      const s = SIZES.find((x) => x.id === sizeId) || SIZES[1];
      return Math.max(0, (p ? p.price : 0) + s.add);
    },
  };

  /* ---------------- Auth ---------------- */
  const auth = {
    users: () => state.adminUsers.slice(),
    current: () => state.user,
    isAdmin: () => !!state.user && state.user.role === 'admin',
    async login(email, password, remember = true) {
      try {
        const data = await api('/api/auth/login', {
          method: 'POST',
          json: { email: String(email).trim(), password, remember },
        });
        await refreshBootstrap();
        emit('session');
        emit('cart');
        emit('wishlist');
        return { ok: true, user: data.user };
      } catch (err) {
        return { ok: false, error: err.code || 'bad_creds', message: err.message, status: err.status };
      }
    },
    async register({ name, email, phone, password }) {
      try {
        const data = await api('/api/auth/register', {
          method: 'POST',
          json: { name: String(name).trim(), email: String(email).trim(), phone: phone || '', password },
        });
        await refreshBootstrap();
        emit('session');
        emit('cart');
        emit('wishlist');
        return { ok: true, user: data.user };
      } catch (err) {
        return { ok: false, error: err.code === 'EMAIL_EXISTS' ? 'exists' : err.code, message: err.message, status: err.status };
      }
    },
    async logout() {
      try { await api('/api/auth/logout', { method: 'POST' }); } catch (_) {}
      state.user = null;
      state.cartLines = [];
      state.wishlistIds = [];
      state.myOrders = [];
      emit('session');
      emit('cart');
      emit('wishlist');
    },
    async update(patch) {
      const data = await api('/api/auth/profile', { method: 'PATCH', json: patch });
      state.user = data.user;
      syncUserPrefsToClient(state.user);
      emit('session');
      return data.user;
    },
    async dashboard() {
      const data = await api('/api/auth/dashboard');
      if (data.user) state.user = data.user;
      if (Array.isArray(data.orders)) {
        state.myOrders = data.orders;
        state.myOrders.forEach(cacheOrder);
      }
      return data;
    },
    async revokeSession(sessionId) {
      return api(`/api/auth/sessions/${encodeURIComponent(sessionId)}`, { method: 'DELETE' });
    },
    async revokeOtherSessions() {
      return api('/api/auth/sessions', { method: 'DELETE' });
    },
    async deleteAccount(password) {
      const data = await api('/api/auth/account', { method: 'DELETE', json: { password } });
      state.user = null;
      state.cartLines = [];
      state.wishlistIds = [];
      state.myOrders = [];
      emit('session');
      emit('cart');
      emit('wishlist');
      return data;
    },
    async setRole(userId, role) {
      const data = await api(`/api/admin/users/${encodeURIComponent(userId)}/role`, {
        method: 'PATCH',
        json: { role },
      });
      const idx = state.adminUsers.findIndex((u) => u.id === userId);
      if (idx >= 0) state.adminUsers[idx] = data.user;
      emit('users');
      return data.user;
    },
    async removeUser(userId) {
      await api(`/api/admin/users/${encodeURIComponent(userId)}`, { method: 'DELETE' });
      state.adminUsers = state.adminUsers.filter((u) => u.id !== userId);
      emit('users');
    },
  };

  /* ---------------- Cart ---------------- */
  const cart = {
    lines: () => state.cartLines.slice(),
    detailed: () => state.cartLines.slice(),
    async fetch() {
      if (!state.user) { state.cartLines = []; return []; }
      const data = await api('/api/cart');
      state.cartLines = Array.isArray(data.lines) ? data.lines : [];
      return state.cartLines.slice();
    },
    async add(productId, opts = {}) {
      if (!state.user) return { ok: false, error: 'auth' };
      try {
        const data = await api('/api/cart', {
          method: 'POST',
          json: {
            productId,
            size: opts.size || 'm',
            qty: Math.max(1, opts.qty || 1),
            note: opts.note || '',
          },
        });
        state.cartLines = Array.isArray(data.lines) ? data.lines : [];
        emit('cart');
        return { ok: true };
      } catch (err) {
        if (err.status === 401) return { ok: false, error: 'auth' };
        return { ok: false, error: 'stock', message: err.message };
      }
    },
    async setQty(lineId, qty) {
      if (!state.user) return null;
      const data = await api(`/api/cart/${encodeURIComponent(lineId)}`, {
        method: 'PATCH',
        json: { qty: Math.max(1, qty) },
      });
      state.cartLines = Array.isArray(data.lines) ? data.lines : [];
      emit('cart');
      return data.qty;
    },
    async remove(lineId) {
      if (!state.user) return null;
      const data = await api(`/api/cart/${encodeURIComponent(lineId)}`, { method: 'DELETE' });
      state.cartLines = Array.isArray(data.lines) ? data.lines : [];
      emit('cart');
      return { line: data.removed };
    },
    async restore(line) {
      if (!state.user || !line) return;
      return cart.add(line.productId, { size: line.size, qty: line.qty, note: line.note || '' });
    },
    async clear() {
      if (!state.user) return;
      await api('/api/cart', { method: 'DELETE' });
      state.cartLines = [];
      emit('cart');
    },
    count: () => (state.user ? state.cartLines.reduce((s, l) => s + l.qty, 0) : 0),
    summary(opts = {}) {
      const lines = opts.lines || state.cartLines;
      const subtotal = lines.reduce((s, l) => s + (l.total != null ? l.total : l.price * l.qty), 0);
      const d = DELIVERY.find((x) => x.id === (opts.delivery || 'regular')) || DELIVERY[0];
      let shipping = lines.length ? d.price : 0;
      if (d.freeOver && subtotal >= d.freeOver) shipping = 0;
      let discount = 0;
      let coupon = null;
      if (opts.couponObj && opts.couponObj.ok) {
        coupon = opts.couponObj;
        discount = coupon.type === 'shipping' ? shipping : coupon.discount;
      }
      return { subtotal, shipping, discount, total: Math.max(0, subtotal + shipping - discount), coupon };
    },
  };

  /* ---------------- Coupons ---------------- */
  const coupons = {
    all: () => state.adminCoupons.slice(),
    map() {
      const out = {};
      for (const c of state.adminCoupons) out[c.code] = c;
      return out;
    },
    async validate(code, subtotal) {
      return api('/api/coupons/validate', {
        method: 'POST',
        json: { code: String(code || '').trim().toUpperCase(), subtotal },
      });
    },
    async save(data) {
      const res = await api('/api/admin/coupons', { method: 'POST', json: data });
      const idx = state.adminCoupons.findIndex((c) => c.code === res.coupon.code);
      if (idx >= 0) state.adminCoupons[idx] = res.coupon;
      else state.adminCoupons.push(res.coupon);
      emit('coupons');
      return res.coupon;
    },
    async remove(code) {
      const upper = String(code || '').trim().toUpperCase();
      await api(`/api/admin/coupons/${encodeURIComponent(upper)}`, { method: 'DELETE' });
      state.adminCoupons = state.adminCoupons.filter((c) => c.code !== upper);
      emit('coupons');
    },
  };

  /* ---------------- Wishlist ---------------- */
  const wishlist = {
    ids: () => state.wishlistIds.slice(),
    has: (id) => state.wishlistIds.includes(id),
    async toggle(id) {
      if (!state.user) return false;
      const data = await api(`/api/wishlist/${encodeURIComponent(id)}`, { method: 'POST' });
      state.wishlistIds = Array.isArray(data.ids) ? data.ids : [];
      emit('wishlist');
      return !!data.added;
    },
    async remove(id) {
      if (!state.user) return;
      const data = await api(`/api/wishlist/${encodeURIComponent(id)}`, { method: 'DELETE' });
      state.wishlistIds = Array.isArray(data.ids) ? data.ids : [];
      emit('wishlist');
    },
  };

  /* ---------------- Orders & Tracking ---------------- */
  function cacheOrder(o) {
    if (!o) return;
    state.ordersById.set(o.id.toUpperCase(), o);
    if (o.tracking?.resi) state.ordersById.set(o.tracking.resi.toUpperCase(), o);
  }

  const orders = {
    all: () => state.adminOrders.slice(),
    mine: () => state.myOrders.slice(),
    get: (id) => state.ordersById.get(String(id || '').trim().toUpperCase()) || null,
    async fetchMine() {
      if (!state.user) { state.myOrders = []; return []; }
      const data = await api('/api/orders');
      state.myOrders = Array.isArray(data.orders) ? data.orders : [];
      state.myOrders.forEach(cacheOrder);
      return state.myOrders.slice();
    },
    async fetchOne(id) {
      const data = await api(`/api/orders/${encodeURIComponent(id)}`);
      cacheOrder(data.order);
      return data.order;
    },
    async track(query) {
      const data = await api(`/api/tracking/${encodeURIComponent(query)}`);
      cacheOrder(data.order);
      return data;
    },
    async fetchSamples() {
      const data = await api('/api/tracking/sample');
      return Array.isArray(data.samples) ? data.samples : [];
    },
    async create(payload, idempotencyKey) {
      const headers = {};
      if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
      const data = await api('/api/orders', { method: 'POST', headers, json: payload });
      cacheOrder(data.order);
      state.cartLines = [];
      emit('cart');
      emit('orders');
      return data.order;
    },
    async pay(id) {
      const data = await api(`/api/orders/${encodeURIComponent(id)}/pay`, { method: 'POST' });
      cacheOrder(data.order);
      emit('orders');
      return data.order;
    },
    async cancel(id) {
      const data = await api(`/api/orders/${encodeURIComponent(id)}/cancel`, { method: 'POST' });
      cacheOrder(data.order);
      emit('orders');
      return data.order;
    },
    async setStatus(id, status, note, opts = {}) {
      const data = await api(`/api/admin/orders/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        json: { status, ...(note ? { note } : {}), ...(opts.location ? { location: opts.location } : {}), ...(opts.manualHold !== undefined ? { manualHold: opts.manualHold } : {}) },
      });
      const idx = state.adminOrders.findIndex((o) => o.id === id);
      if (idx >= 0) state.adminOrders[idx] = { ...state.adminOrders[idx], ...data.order };
      cacheOrder(data.order);
      emit('orders');
      return data.order;
    },
    async addTrackingLog(id, payload) {
      const data = await api(`/api/admin/orders/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        json: payload,
      });
      const idx = state.adminOrders.findIndex((o) => o.id === id);
      if (idx >= 0) state.adminOrders[idx] = { ...state.adminOrders[idx], ...data.order };
      cacheOrder(data.order);
      emit('orders');
      return data.order;
    },
    async remove(id) {
      await api(`/api/orders/${encodeURIComponent(id)}`, { method: 'DELETE' });
      state.myOrders = state.myOrders.filter((o) => o.id !== id);
      state.adminOrders = state.adminOrders.filter((o) => o.id !== id);
      orderById.delete(id);
      emit('orders');
    },
    async adminRemove(id) {
      await api(`/api/admin/orders/${encodeURIComponent(id)}`, { method: 'DELETE' });
      state.myOrders = state.myOrders.filter((o) => o.id !== id);
      state.adminOrders = state.adminOrders.filter((o) => o.id !== id);
      orderById.delete(id);
      emit('orders');
    },
  };

  /* ---------------- Reviews ---------------- */
  const EMPTY_REV_STATS = { avg: 0, count: 0, dist: [0, 0, 0, 0, 0] };
  const reviews = {
    all: () => (state.adminReviews.length ? state.adminReviews.slice() : state.featuredReviews.slice()),
    forProduct: (pid) => (state.reviewsByProduct.get(pid) || []).slice(),
    stats(pid) {
      const st = state.reviewStats[pid];
      return st ? { avg: st.avg, count: st.count, dist: st.dist.slice() } : { avg: 0, count: 0, dist: EMPTY_REV_STATS.dist.slice() };
    },
    async add({ productId, rating, title, text }) {
      const data = await api('/api/reviews', {
        method: 'POST',
        json: { productId, rating, title, text },
      });
      const existing = state.reviewsByProduct.get(productId) || [];
      state.reviewsByProduct.set(productId, [data.review, ...existing]);
      if (data.stats) state.reviewStats[productId] = data.stats;
      emit('reviews');
      return { ok: true, review: data.review };
    },
    async markHelpful(rid) {
      const data = await api(`/api/reviews/${encodeURIComponent(rid)}/helpful`, { method: 'POST' });
      const updated = data.review;
      const list = state.reviewsByProduct.get(updated.productId);
      if (list) {
        const idx = list.findIndex((r) => r.id === rid);
        if (idx >= 0) list[idx] = updated;
      }
      emit('reviews');
      return updated;
    },
    async remove(rid) {
      await api(`/api/admin/reviews/${encodeURIComponent(rid)}`, { method: 'DELETE' });
      state.adminReviews = state.adminReviews.filter((r) => r.id !== rid);
      emit('reviews');
    },
    async update(rid, payload) {
      const data = await api(`/api/reviews/${encodeURIComponent(rid)}`, { method: 'PATCH', json: payload });
      const updated = data.review;
      const list = state.reviewsByProduct.get(updated.productId);
      if (list) {
        const idx = list.findIndex((r) => r.id === rid);
        if (idx >= 0) list[idx] = updated;
      }
      if (data.stats) state.reviewStats[updated.productId] = data.stats;
      emit('reviews');
      return data;
    },
    async removeMine(rid) {
      const data = await api(`/api/reviews/${encodeURIComponent(rid)}`, { method: 'DELETE' });
      if (data.productId && data.stats) state.reviewStats[data.productId] = data.stats;
      const list = data.productId ? state.reviewsByProduct.get(data.productId) : null;
      if (list) state.reviewsByProduct.set(data.productId, list.filter((r) => r.id !== rid));
      emit('reviews');
      return data;
    },
  };

  /* ---------------- Admin Loader ---------------- */
  const admin = {
    async load() {
      const data = await api('/api/admin/overview');
      state.adminProducts = data.products || [];
      state.adminOrders = data.orders || [];
      state.adminCoupons = data.coupons || [];
      state.adminUsers = data.users || [];
      state.adminReviews = data.reviews || [];
      state.adminOrders.forEach(cacheOrder);
      rebuildProductIndex();
      return data;
    },
  };

  B.db = {
    ready,
    refreshBootstrap,
    api,
    products,
    auth,
    cart,
    wishlist,
    orders,
    reviews,
    coupons,
    admin,
    COURIERS,
    SIZES,
    DELIVERY,
    PAYMENT_METHODS,
    FLOW,
    FEELINGS,
    TYPES,
  };
})(window.Bloom);

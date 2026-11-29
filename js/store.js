/**
 * BLOOM — localStorage data layer
 * All keys are prefixed with "bloom." and every write dispatches
 * `bloom:change` on document with detail { key }.
 *
 * API summary (window.Bloom):
 *   Bloom.store.get(key, fallback) / set(key, value) / remove(key)
 *   Bloom.fmt.price(n) / date(ts) / dateTime(ts) / relative(ts)
 *   Bloom.db.products  .all({ all }) .get(id) .save(p) .remove(id) .search(q)
 *   Bloom.db.auth      .current() .login(email, pw) .register(data) .logout() .isAdmin() .update(patch) .users()
 *   Bloom.db.cart      .lines() .detailed() .add(pid, {qty,size,note}) .setQty(lineId, q) .remove(lineId) .restore(line, idx) .clear() .count() .summary(opts)
 *   Bloom.db.wishlist  .ids() .has(id) .toggle(id) .remove(id)
 *   Bloom.db.orders    .all() .mine() .get(id) .create(data) .update(id, patch) .setStatus(id, s) .pay(id) .cancel(id)
 *   Bloom.db.reviews   .forProduct(pid) .stats(pid) .add(data) .canReview(pid) .hasPurchased(pid) .markHelpful(rid) .all() .remove(rid)
 *   Bloom.db.coupons   .validate(code, subtotal)
 *   Bloom.db.SIZES, DELIVERY, PAYMENT_METHODS, FLOW, FEELINGS, TYPES
 */
window.Bloom = window.Bloom || {};
(function (B) {
  const P = 'bloom.';
  const DAY = 86400000;

  /* ---------------- Low-level store + write-invalidated cache ---------------- */
  const memCache = new Map();
  let prodByIdCache = null;
  let revIndexCache = null;
  let ordersSortedCache = null;
  let authUserCache = undefined;

  function invalidate(key) {
    memCache.delete(key);
    if (key === 'products') prodByIdCache = null;
    else if (key === 'reviews') revIndexCache = null;
    else if (key === 'orders') ordersSortedCache = null;
    else if (key === 'session' || key === 'users') authUserCache = undefined;
  }

  const store = {
    get(key, fallback = null) {
      let val;
      if (memCache.has(key)) {
        val = memCache.get(key);
      } else {
        try {
          const raw = localStorage.getItem(P + key);
          if (raw == null) return fallback;
          val = JSON.parse(raw);
          memCache.set(key, val);
        } catch (e) { return fallback; }
      }
      return Array.isArray(val) ? val.slice() : val;
    },
    set(key, value) {
      try { localStorage.setItem(P + key, JSON.stringify(value)); }
      catch (e) { console.warn('[Bloom] localStorage penuh / gagal menyimpan', e); if (B.ui) B.ui.snackbar('Penyimpanan browser penuh', { icon: 'error' }); return false; }
      invalidate(key);
      memCache.set(key, Array.isArray(value) ? value.slice() : value);
      document.dispatchEvent(new CustomEvent('bloom:change', { detail: { key } }));
      return true;
    },
    remove(key) {
      try { localStorage.removeItem(P + key); } catch (e) {}
      invalidate(key);
      document.dispatchEvent(new CustomEvent('bloom:change', { detail: { key } }));
    },
  };
  window.addEventListener('storage', (e) => {
    if (e.key && e.key.startsWith(P)) {
      const k = e.key.slice(P.length);
      invalidate(k);
      document.dispatchEvent(new CustomEvent('bloom:change', { detail: { key: k, external: true } }));
    }
  });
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

  /* ---------------- Utils ---------------- */
  const uid = (pre = '') => pre + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const hash = (s) => { let h = 5381; for (const c of String(s)) h = (Math.imul(h, 33) ^ c.charCodeAt(0)) >>> 0; return 'h' + h.toString(36); };
  const clone = (o) => JSON.parse(JSON.stringify(o));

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
  const DEFAULT_COUPONS = {
    BLOOM10: { code: 'BLOOM10', type: 'percent', value: 10, min: 0, active: true, label: { id: 'Diskon 10%', en: '10% off' } },
    FIRSTBLOOM: { code: 'FIRSTBLOOM', type: 'fixed', value: 50000, min: 300000, active: true, label: { id: 'Potongan Rp50.000 (min. Rp300.000)', en: 'Rp50,000 off (min. Rp300,000)' } },
    FREESHIP: { code: 'FREESHIP', type: 'shipping', value: 0, min: 0, active: true, label: { id: 'Gratis ongkir', en: 'Free delivery' } },
  };
  const COURIERS = [
    { name: 'Bima Pratama', phone: '0812-8840-1920', vehicle: 'Bloom Chilled Van · B 1942 BLM', rating: '4.9' },
    { name: 'Rendi Wijaya', phone: '0813-7721-4055', vehicle: 'Bloom Express Van · B 2718 FLR', rating: '4.9' },
    { name: 'Dimas Anggara', phone: '0811-9450-3318', vehicle: 'Floral Cold-Box Motor · B 4810 BL', rating: '4.8' },
    { name: 'Arif Hidayat', phone: '0856-9120-6642', vehicle: 'Bloom Chilled Van · B 3507 BLM', rating: '5.0' },
  ];

  /* ---------------- Seeding ---------------- */
  function seed() {
    if (store.get('version') === B.seed.VERSION) return;
    store.set('products', clone(B.seed.products));
    store.set('reviews', clone(B.seed.reviews));
    if (!store.get('coupons')) store.set('coupons', clone(DEFAULT_COUPONS));
    const adminUser = { id: 'u_admin', name: 'Admin Bloom', email: 'admin@bloom.id', phone: '081200000000', password: hash('admin123'), role: 'admin', createdAt: Date.now() - 200 * DAY };
    const existingUsers = store.get('users', []).filter((u) => u.email !== 'demo@bloom.id' && u.email !== 'admin@bloom.id');
    store.set('users', [adminUser].concat(existingUsers));
    const curSession = store.get('session');
    if (curSession && curSession.userId === 'u_demo') store.remove('session');
    store.remove('cart.guest');
    store.remove('wishlist.guest');
    store.remove('cart.u_demo');
    store.remove('wishlist.u_demo');
    const realOrders = store.get('orders', []).filter((o) => !o.demo && !o.seeded);
    store.set('orders', B.seed.initialOrders('u_nadia_seed').concat(realOrders));
    store.set('version', B.seed.VERSION);
  }

  /* ---------------- Products ---------------- */
  const products = {
    all(opts = {}) { const list = store.get('products', []); return opts.all ? list : list.filter((p) => p.active !== false); },
    get(id) {
      if (!prodByIdCache) prodByIdCache = new Map(store.get('products', []).map((p) => [p.id, p]));
      return prodByIdCache.get(id) || null;
    },
    save(p) {
      const list = store.get('products', []);
      if (!p.id) {
        p.id = uid('p');
        p.createdAt = Date.now();
        p.sold = p.sold || 0;
        p.image = p.image || '';
        p.sku = p.sku || ('BLM-' + p.id.slice(-4).toUpperCase());
      }
      const i = list.findIndex((x) => x.id === p.id);
      if (i >= 0) list[i] = Object.assign({}, list[i], p); else list.unshift(p);
      if (!store.set('products', list)) return null;
      return p;
    },
    remove(id) { store.set('products', store.get('products', []).filter((p) => p.id !== id)); },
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
    users: () => store.get('users', []),
    current() {
      if (authUserCache !== undefined) return authUserCache;
      const s = store.get('session');
      if (!s) return (authUserCache = null);
      const u = auth.users().find((x) => x.id === s.userId);
      if (!u) return (authUserCache = null);
      const { password, ...safe } = u;
      return (authUserCache = safe);
    },
    isAdmin() { const u = auth.current(); return !!u && u.role === 'admin'; },
    login(email, password, remember = true) {
      email = String(email).trim().toLowerCase();
      const u = auth.users().find((x) => x.email.toLowerCase() === email);
      if (!u) return { ok: false, error: 'email' };
      if (u.password !== hash(password)) return { ok: false, error: 'password' };
      store.set('session', { userId: u.id, at: Date.now(), remember });
      return { ok: true, user: auth.current() };
    },
    register({ name, email, phone, password }) {
      email = String(email).trim().toLowerCase();
      const users = auth.users();
      if (users.some((u) => u.email.toLowerCase() === email)) return { ok: false, error: 'exists' };
      const u = { id: uid('u_'), name: String(name).trim(), email, phone: phone || '', password: hash(password), role: 'customer', createdAt: Date.now() };
      users.push(u);
      store.set('users', users);
      return auth.login(email, password);
    },
    logout() { store.remove('session'); },
    update(patch) {
      const s = store.get('session'); if (!s) return null;
      const users = auth.users();
      const i = users.findIndex((u) => u.id === s.userId);
      if (i < 0) return null;
      if (patch.password) patch.password = hash(patch.password);
      users[i] = Object.assign({}, users[i], patch);
      store.set('users', users);
      return auth.current();
    },
    setRole(userId, role) { const users = auth.users(); const u = users.find((x) => x.id === userId); if (u) { u.role = role; store.set('users', users); } },
    removeUser(userId) { store.set('users', auth.users().filter((u) => u.id !== userId)); },
  };

  const ownerKey = () => { const u = auth.current(); return u ? u.id : null; };

  /* ---------------- Cart (Account Required) ---------------- */
  const cart = {
    key: () => { const k = ownerKey(); return k ? 'cart.' + k : null; },
    lines: () => { const k = cart.key(); return k ? store.get(k, []) : []; },
    save: (l) => { const k = cart.key(); if (k) store.set(k, l); },
    detailed() {
      return cart.lines().map((l) => {
        const p = products.get(l.productId);
        if (!p) return null;
        const unit = products.priceFor(p, l.size);
        return Object.assign({}, l, { product: p, unit, total: unit * l.qty });
      }).filter(Boolean);
    },
    add(productId, opts = {}) {
      if (!auth.current()) return { ok: false, error: 'auth' };
      const p = products.get(productId);
      if (!p || p.stock <= 0 || p.active === false) return { ok: false, error: 'stock' };
      const size = opts.size || 'm';
      const qty = Math.max(1, opts.qty || 1);
      const lines = cart.lines();
      const e = lines.find((l) => l.productId === productId && l.size === size && (l.note || '') === (opts.note || ''));
      if (e) e.qty = Math.min(p.stock, e.qty + qty);
      else lines.push({ id: uid('l'), productId, size, qty: Math.min(p.stock, qty), note: opts.note || '', addedAt: Date.now() });
      cart.save(lines);
      return { ok: true };
    },
    setQty(lineId, qty) {
      if (!auth.current()) return;
      const lines = cart.lines();
      const l = lines.find((x) => x.id === lineId);
      if (!l) return;
      const p = products.get(l.productId);
      l.qty = Math.max(1, Math.min(p ? p.stock : 99, qty));
      cart.save(lines);
      return l.qty;
    },
    remove(lineId) {
      if (!auth.current()) return null;
      const lines = cart.lines();
      const idx = lines.findIndex((x) => x.id === lineId);
      if (idx < 0) return null;
      const [removed] = lines.splice(idx, 1);
      cart.save(lines);
      return { line: removed, index: idx };
    },
    restore(line, index) {
      if (!auth.current()) return;
      const lines = cart.lines();
      lines.splice(index, 0, line);
      cart.save(lines);
    },
    clear() { if (auth.current()) cart.save([]); },
    count() { return auth.current() ? cart.lines().reduce((s, l) => s + l.qty, 0) : 0; },
    /** opts: { coupon, delivery, lines } → { subtotal, shipping, discount, total, coupon } */
    summary(opts = {}) {
      const lines = opts.lines || cart.detailed();
      const subtotal = lines.reduce((s, l) => s + (l.total != null ? l.total : l.price * l.qty), 0);
      const d = DELIVERY.find((x) => x.id === (opts.delivery || 'regular')) || DELIVERY[0];
      let shipping = lines.length ? d.price : 0;
      if (d.freeOver && subtotal >= d.freeOver) shipping = 0;
      let discount = 0;
      let coupon = null;
      if (opts.coupon) {
        const v = coupons.validate(opts.coupon, subtotal);
        if (v.ok) { coupon = v; if (v.type === 'shipping') { discount = shipping; } else discount = v.discount; }
      }
      return { subtotal, shipping, discount, total: Math.max(0, subtotal + shipping - discount), coupon };
    },
  };

  /* ---------------- Coupons ---------------- */
  const coupons = {
    map() { return store.get('coupons', clone(DEFAULT_COUPONS)); },
    all() { return Object.values(coupons.map()); },
    get list() { return coupons.map(); },
    save(data) {
      const map = coupons.map();
      const code = String(data.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
      if (!code) return null;
      map[code] = {
        code,
        type: data.type || 'percent',
        value: Math.max(0, Number(data.value) || 0),
        min: Math.max(0, Number(data.min) || 0),
        active: data.active !== false,
        label: data.label || { id: code, en: code },
      };
      store.set('coupons', map);
      return map[code];
    },
    remove(code) {
      const map = coupons.map();
      delete map[String(code || '').trim().toUpperCase()];
      store.set('coupons', map);
    },
    validate(code, subtotal) {
      code = String(code || '').trim().toUpperCase();
      const c = coupons.map()[code];
      if (!c || c.active === false) return { ok: false, error: 'invalid' };
      if (subtotal < (c.min || 0)) return { ok: false, error: 'min', min: c.min };
      const discount = c.type === 'percent' ? Math.round(subtotal * c.value / 100) : c.type === 'fixed' ? c.value : 0;
      return { ok: true, code, type: c.type, discount, label: c.label };
    },
  };

  /* ---------------- Wishlist (Account Required) ---------------- */
  const wishlist = {
    key: () => { const k = ownerKey(); return k ? 'wishlist.' + k : null; },
    ids: () => { const k = wishlist.key(); return k ? store.get(k, []) : []; },
    has: (id) => wishlist.ids().includes(id),
    toggle(id) {
      if (!auth.current()) return false;
      const ids = wishlist.ids();
      const i = ids.indexOf(id);
      if (i >= 0) ids.splice(i, 1); else ids.unshift(id);
      store.set(wishlist.key(), ids);
      return i < 0;
    },
    remove(id) {
      if (!auth.current()) return;
      store.set(wishlist.key(), wishlist.ids().filter((x) => x !== id));
    },
  };

  /* ---------------- Orders & Live Timed Tracking ---------------- */
  function makeResi(id, method) {
    const prefix = method === 'express' ? 'EXP' : method === 'pickup' ? 'PKP' : 'REG';
    return 'BLM-' + prefix + '-' + String(id).replace(/^BLM/, '');
  }
  function localDateStr(ts = Date.now()) {
    const d = new Date(ts);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  function computeEtaAt(delivery = {}, baseTs = Date.now()) {
    const m = delivery.method || 'regular';
    if (m === 'express') return baseTs + 45 * 60000;
    if (m === 'pickup') return baseTs + 35 * 60000;
    if (delivery.date && delivery.date > localDateStr(baseTs)) {
      const slotHour = delivery.slot === '17-20' ? 18 : delivery.slot === '13-16' ? 14 : 11;
      const d = new Date(delivery.date + 'T00:00:00');
      if (!isNaN(d.getTime())) {
        d.setHours(slotHour, 30, 0, 0);
        return d.getTime();
      }
    }
    return baseTs + 150 * 60000;
  }
  function buildScheduleForOrder(o, baseTs) {
    const courier = (o.tracking && o.tracking.courier) || COURIERS[Math.floor(Math.random() * COURIERS.length)];
    const method = o.delivery?.method || 'regular';
    const city = o.recipient?.city || 'Jakarta';
    const addr = o.recipient?.address || city;
    const recipient = o.recipient?.name || 'Penerima';

    if (method === 'pickup') {
      return [
        {
          offsetMs: 20000, status: 'processing', done: false,
          note: { id: 'Florist Bloom Studio sedang merangkai bunga pilihan & menulis kartu ucapanmu.', en: 'Bloom Studio florist is arranging your fresh flowers & greeting card.' },
          location: { id: 'Workshop Florist · Kemang', en: 'Florist Studio · Kemang' },
        },
        {
          offsetMs: 42000, status: 'processing', done: false,
          note: { id: 'Rangkaian selesai dikemas di ruang sejuk & siap diambil di konter Bloom Studio.', en: 'Bouquet arranged and chilled, ready for pickup at Bloom Studio counter.' },
          location: { id: 'Konter Ambil Bloom Studio', en: 'Bloom Studio Pickup Counter' },
        },
        {
          offsetMs: 68000, status: 'delivered', done: false,
          note: { id: `Pesanan telah diambil oleh ${recipient} di Bloom Studio Jakarta.`, en: `Order picked up by ${recipient} at Bloom Studio Jakarta.` },
          location: { id: 'Bloom Studio Jakarta (Selesai)', en: 'Bloom Studio Jakarta (Completed)' },
        },
      ].map((c) => Object.assign({}, c, { at: baseTs + c.offsetMs }));
    }

    return [
      {
        offsetMs: 20000, status: 'processing', done: false,
        note: { id: 'Florist kami sedang merangkai bunga segar & menyiapkan kartu ucapan personal.', en: 'Our florist is arranging fresh flowers & preparing your personal card.' },
        location: { id: 'Workshop Bloom Studio · Kemang', en: 'Bloom Studio Workshop · Kemang' },
      },
      {
        offsetMs: 44000, status: 'processing', done: false,
        note: { id: `Rangkaian lulus pengecekan kesegaran, dikemas aman, & diserahkan ke kurir ${courier.name}.`, en: `Quality-checked, neatly packed with hydration wrap, & handed to courier ${courier.name}.` },
        location: { id: 'Pos Pengiriman Bloom Studio', en: 'Bloom Studio Dispatch' },
      },
      {
        offsetMs: 68000, status: 'shipped', done: false,
        note: { id: `Kurir ${courier.name} (${courier.vehicle}) sedang berangkat mengantar paket ke ${city}.`, en: `Courier ${courier.name} (${courier.vehicle}) is on the way toward ${city}.` },
        location: { id: `Dalam Perjalanan · Menuju ${city}`, en: `In Transit · Heading to ${city}` },
      },
      {
        offsetMs: 94000, status: 'shipped', done: false,
        note: { id: `Kurir sudah dekat di sekitar area ${addr} (±500m). Mohon pastikan penerima siap.`, en: `Courier is approaching ${addr} (±500m away). Please keep recipient available.` },
        location: { id: `Area Tujuan · ${city}`, en: `Near Destination · ${city}` },
      },
      {
        offsetMs: 120000, status: 'delivered', done: false,
        note: { id: `Paket bunga telah diterima oleh ${recipient} di ${addr}.`, en: `Floral parcel delivered to ${recipient} at ${addr}.` },
        location: { id: `${city} (Tiba)`, en: `${city} (Delivered)` },
      },
    ].map((c) => Object.assign({}, c, { at: baseTs + c.offsetMs }));
  }

  function initOrderTracking(o, baseTs, startProcessing = false) {
    const courier = (o.tracking && o.tracking.courier) || COURIERS[Math.floor(Math.random() * COURIERS.length)];
    const initialNote = startProcessing
      ? { id: 'Pesanan COD dikonfirmasi — florist mulai menyiapkan rangkaian bungamu.', en: 'COD order confirmed — florist has started preparing your bouquet.' }
      : { id: 'Pembayaran terverifikasi — pesanan diteruskan ke meja florist Bloom Studio.', en: 'Payment verified — order queued at Bloom Studio florist bench.' };
    const initialLoc = { id: 'Bloom Studio · Jakarta Selatan', en: 'Bloom Studio · South Jakarta' };
    o.tracking = {
      resi: (o.tracking && o.tracking.resi) || makeResi(o.id, o.delivery?.method),
      courier,
      displayEtaAt: computeEtaAt(o.delivery, baseTs),
      deliveredAt: null,
      currentNote: initialNote,
      currentLocation: initialLoc,
      lastUpdateAt: baseTs,
    };
    o.trackingLogs = o.trackingLogs || [];
    o.trackingLogs.push({ status: o.status, note: initialNote, location: initialLoc, at: baseTs });
    o.trackingSchedule = buildScheduleForOrder(o, baseTs);
    o.manualHold = false;
  }

  function applyDueProgress(list) {
    const now = Date.now();
    let changed = false;
    list.forEach((o) => {
      if (o.status === 'awaiting_payment' && o.payment && o.payment.expiresAt && now > o.payment.expiresAt) {
        o.status = 'cancelled';
        o.payment.status = 'expired';
        const note = { id: 'Pesanan dibatalkan otomatis karena melewati batas waktu pembayaran.', en: 'Order automatically cancelled due to expired payment window.' };
        o.timeline.push({ status: 'cancelled', at: o.payment.expiresAt, note: 'expired' });
        o.trackingLogs = o.trackingLogs || [];
        o.trackingLogs.push({ status: 'cancelled', note, location: { id: 'Sistem Bloom', en: 'Bloom System' }, at: o.payment.expiresAt });
        if (o.tracking) { o.tracking.currentNote = note; o.tracking.lastUpdateAt = o.payment.expiresAt; }
        restockBatch([o]);
        changed = true;
      }
      if (!o.manualHold && Array.isArray(o.trackingSchedule) && ['paid', 'processing', 'shipped'].includes(o.status)) {
        o.trackingSchedule.forEach((cp) => {
          if (!cp.done && cp.at <= now) {
            cp.done = true;
            if (o.status !== cp.status) {
              o.status = cp.status;
              o.timeline.push({ status: cp.status, at: cp.at });
            }
            o.trackingLogs = o.trackingLogs || [];
            o.trackingLogs.push({ status: cp.status, note: cp.note, location: cp.location, at: cp.at });
            o.tracking = o.tracking || {};
            o.tracking.currentNote = cp.note;
            o.tracking.currentLocation = cp.location;
            o.tracking.lastUpdateAt = cp.at;
            if (cp.status === 'delivered') {
              o.tracking.deliveredAt = cp.at;
              if (o.payment && o.payment.status === 'cod') { o.payment.status = 'paid'; o.payment.paidAt = cp.at; }
            }
            changed = true;
          }
        });
      }
    });
    return changed;
  }

  const orders = {
    syncProgress() {
      const list = store.get('orders', []);
      const changed = applyDueProgress(list);
      if (changed) store.set('orders', list);
      return changed;
    },
    all() {
      const now = Date.now();
      if (ordersSortedCache) {
        const needsWork = ordersSortedCache.some((o) =>
          (o.status === 'awaiting_payment' && o.payment?.expiresAt && now > o.payment.expiresAt) ||
          (!o.manualHold && o.trackingSchedule?.some((cp) => !cp.done && cp.at <= now))
        );
        if (!needsWork) return ordersSortedCache.slice();
      }
      const list = store.get('orders', []);
      if (applyDueProgress(list)) store.set('orders', list);
      ordersSortedCache = list.sort((a, b) => b.createdAt - a.createdAt);
      return ordersSortedCache.slice();
    },
    mine() { const u = auth.current(); return u ? orders.all().filter((o) => o.userId === u.id) : []; },
    get(id) {
      const q = String(id || '').trim().toUpperCase();
      if (!q) return null;
      return orders.all().find((o) => o.id === q || (o.tracking && String(o.tracking.resi || '').toUpperCase() === q)) || null;
    },
    create(data) {
      const u = auth.current();
      if (!u) return null;
      const s = cart.summary({ lines: data.items, delivery: data.delivery.method, coupon: data.coupon });
      const now = Date.now();
      const isCod = data.payment.method === 'cod';
      const id = 'BLM' + now.toString(36).slice(-5).toUpperCase() + Math.random().toString(36).slice(2, 4).toUpperCase();
      const awaitingNote = { id: 'Menunggu konfirmasi pembayaran pelanggan.', en: 'Awaiting customer payment confirmation.' };
      const initLoc = { id: 'Sistem Bloom', en: 'Bloom Checkout' };
      const o = {
        id, userId: u.id, items: data.items, subtotal: s.subtotal, shipping: s.shipping, discount: s.discount, total: s.total,
        coupon: s.coupon ? s.coupon.code : null, recipient: data.recipient, sender: data.sender || { name: u.name, anonymous: false }, cardMessage: data.cardMessage || '',
        delivery: data.delivery,
        payment: {
          method: data.payment.method, channel: data.payment.channel || '', status: isCod ? 'cod' : 'pending',
          expiresAt: isCod ? null : now + DAY, paidAt: null,
          ref: data.payment.method === 'bank' ? '8808' + String(Math.floor(Math.random() * 1e12)).padStart(12, '0') : 'BLM-' + Math.random().toString(36).slice(2, 10).toUpperCase(),
        },
        tracking: {
          resi: makeResi(id, data.delivery.method),
          courier: COURIERS[Math.floor(Math.random() * COURIERS.length)],
          displayEtaAt: computeEtaAt(data.delivery, now),
          deliveredAt: null,
          currentNote: awaitingNote,
          currentLocation: initLoc,
          lastUpdateAt: now,
        },
        trackingLogs: [{ status: 'awaiting_payment', note: awaitingNote, location: initLoc, at: now }],
        manualHold: false,
        status: isCod ? 'processing' : 'awaiting_payment',
        timeline: isCod ? [{ status: 'awaiting_payment', at: now }, { status: 'processing', at: now }] : [{ status: 'awaiting_payment', at: now }],
        createdAt: now,
      };
      if (isCod) initOrderTracking(o, now, true);
      const list = store.get('orders', []);
      list.unshift(o);
      store.set('orders', list);
      const ps = store.get('products', []);
      data.items.forEach((it) => { const p = ps.find((x) => x.id === it.productId); if (p) { p.stock = Math.max(0, p.stock - it.qty); p.sold = (p.sold || 0) + it.qty; } });
      store.set('products', ps);
      return o;
    },
    update(id, patch) {
      const list = store.get('orders', []);
      const o = list.find((x) => x.id === id);
      if (!o) return null;
      Object.assign(o, patch);
      store.set('orders', list);
      return o;
    },
    setStatus(id, status, note, opts = {}) {
      const list = store.get('orders', []);
      const o = list.find((x) => x.id === id);
      if (!o) return null;
      const now = Date.now();
      const wasCancelled = o.status === 'cancelled';
      if (o.status !== status) {
        o.status = status;
        o.timeline.push({ status, at: now, note: note || '' });
      }
      if (status !== 'awaiting_payment' && status !== 'cancelled' && o.payment.status === 'pending') {
        o.payment.status = 'paid';
        o.payment.paidAt = now;
      }
      if (status === 'delivered') {
        o.tracking = o.tracking || {};
        o.tracking.deliveredAt = now;
        if (o.payment.status === 'cod') { o.payment.status = 'paid'; o.payment.paidAt = now; }
      }
      if (status === 'cancelled' && !wasCancelled) restock(o, list);
      if (opts.manualHold !== undefined) o.manualHold = !!opts.manualHold;
      else if (['cancelled', 'delivered'].includes(status) || note) o.manualHold = true;
      const defaultMsg = { id: `Status pesanan diperbarui ke "${status}".`, en: `Order status updated to "${status}".` };
      const logNote = note ? { id: note, en: note } : defaultMsg;
      const logLoc = opts.location ? { id: opts.location, en: opts.location } : (o.tracking?.currentLocation || { id: 'Bloom Studio', en: 'Bloom Studio' });
      o.tracking = o.tracking || {};
      o.tracking.currentNote = logNote;
      o.tracking.currentLocation = logLoc;
      o.tracking.lastUpdateAt = now;
      o.trackingLogs = o.trackingLogs || [];
      o.trackingLogs.push({ status, note: logNote, location: logLoc, at: now });
      store.set('orders', list);
      return o;
    },
    addTrackingLog(id, { status, note, location, courierName, resi, displayEtaAt, manualHold }) {
      const list = store.get('orders', []);
      const o = list.find((x) => x.id === id);
      if (!o) return null;
      const now = Date.now();
      o.tracking = o.tracking || {};
      if (courierName) o.tracking.courier = Object.assign({}, o.tracking.courier || COURIERS[0], { name: courierName });
      if (resi) o.tracking.resi = resi;
      if (displayEtaAt) o.tracking.displayEtaAt = displayEtaAt;
      if (typeof manualHold === 'boolean') {
        o.manualHold = manualHold;
        if (!manualHold && ['paid', 'processing', 'shipped'].includes(status || o.status)) {
          o.trackingSchedule = buildScheduleForOrder(o, now);
        }
      }
      if (status && o.status !== status) {
        const wasCancelled = o.status === 'cancelled';
        o.status = status;
        o.timeline.push({ status, at: now });
        if (status === 'delivered') {
          o.tracking.deliveredAt = now;
          if (o.payment && o.payment.status === 'cod') { o.payment.status = 'paid'; o.payment.paidAt = now; }
        }
        if (status === 'cancelled' && !wasCancelled) restock(o, list);
      }
      if (note || location) {
        const logNote = note ? { id: note, en: note } : (o.tracking.currentNote || { id: 'Pembaruan pengiriman', en: 'Delivery update' });
        const logLoc = location ? { id: location, en: location } : (o.tracking.currentLocation || { id: 'Bloom Studio', en: 'Bloom Studio' });
        o.tracking.currentNote = logNote;
        o.tracking.currentLocation = logLoc;
        o.tracking.lastUpdateAt = now;
        o.trackingLogs = o.trackingLogs || [];
        o.trackingLogs.push({ status: o.status, note: logNote, location: logLoc, at: now });
      }
      store.set('orders', list);
      return o;
    },
    pay(id) {
      const list = store.get('orders', []);
      const o = list.find((x) => x.id === id);
      if (!o || o.status !== 'awaiting_payment') return o;
      const now = Date.now();
      o.payment.status = 'paid'; o.payment.paidAt = now;
      o.status = 'paid';
      o.timeline.push({ status: 'paid', at: now });
      initOrderTracking(o, now, false);
      store.set('orders', list);
      return o;
    },
    cancel(id) { return orders.setStatus(id, 'cancelled', 'Dibatalkan oleh pelanggan', { location: 'Sistem Bloom' }); },
  };
  function restockBatch(expiredList) {
    const ps = store.get('products', []);
    let touched = false;
    expiredList.forEach((o) => {
      o.items.forEach((it) => {
        const p = ps.find((x) => x.id === it.productId);
        if (p) { p.stock += it.qty; p.sold = Math.max(0, (p.sold || 0) - it.qty); touched = true; }
      });
    });
    if (touched) store.set('products', ps);
  }
  function restock(o) { restockBatch([o]); }

  /* ---------------- Reviews ---------------- */
  function ensureReviewsIndex() {
    if (revIndexCache) return revIndexCache;
    const sorted = store.get('reviews', []).sort((a, b) => b.createdAt - a.createdAt);
    const byProduct = new Map();
    const statsByProduct = new Map();
    for (let i = 0; i < sorted.length; i++) {
      const r = sorted[i];
      let arr = byProduct.get(r.productId);
      if (!arr) { arr = []; byProduct.set(r.productId, arr); }
      arr.push(r);
    }
    byProduct.forEach((arr, pid) => {
      const dist = [0, 0, 0, 0, 0];
      let sum = 0;
      for (let i = 0; i < arr.length; i++) {
        const idx = arr[i].rating - 1;
        if (idx >= 0 && idx < 5) dist[idx]++;
        sum += arr[i].rating;
      }
      statsByProduct.set(pid, { avg: Math.round((sum / arr.length) * 10) / 10, count: arr.length, dist });
    });
    revIndexCache = { sorted, byProduct, statsByProduct };
    return revIndexCache;
  }

  const EMPTY_REV_STATS = { avg: 0, count: 0, dist: [0, 0, 0, 0, 0] };
  const reviews = {
    all: () => ensureReviewsIndex().sorted.slice(),
    forProduct: (pid) => (ensureReviewsIndex().byProduct.get(pid) || []).slice(),
    stats(pid) {
      const st = ensureReviewsIndex().statsByProduct.get(pid);
      return st ? { avg: st.avg, count: st.count, dist: st.dist.slice() } : { avg: 0, count: 0, dist: EMPTY_REV_STATS.dist.slice() };
    },
    hasPurchased(pid) { return orders.mine().some((o) => o.status === 'delivered' && o.items.some((i) => i.productId === pid)); },
    canReview(pid) { const u = auth.current(); return !!u && !reviews.forProduct(pid).some((r) => r.userId === u.id); },
    add({ productId, rating, title, text }) {
      const u = auth.current();
      if (!u) return { ok: false, error: 'auth' };
      const r = { id: uid('r'), productId, userId: u.id, userName: u.name, rating, title, text, createdAt: Date.now(), helpful: 0, helpfulBy: [], verified: reviews.hasPurchased(productId) };
      const list = store.get('reviews', []);
      list.unshift(r);
      store.set('reviews', list);
      return { ok: true, review: r };
    },
    markHelpful(rid) {
      const list = store.get('reviews', []);
      const r = list.find((x) => x.id === rid);
      if (!r) return null;
      const who = ownerKey() || 'guest';
      r.helpfulBy = r.helpfulBy || [];
      if (r.helpfulBy.includes(who)) { r.helpfulBy = r.helpfulBy.filter((x) => x !== who); r.helpful--; } else { r.helpfulBy.push(who); r.helpful++; }
      store.set('reviews', list);
      return r;
    },
    remove(rid) { store.set('reviews', store.get('reviews', []).filter((r) => r.id !== rid)); },
  };

  B.db = { products, auth, cart, wishlist, orders, reviews, coupons, COURIERS, SIZES, DELIVERY, PAYMENT_METHODS, FLOW, FEELINGS, TYPES, uid, hash, reset() { memCache.clear(); prodByIdCache = revIndexCache = ordersSortedCache = null; authUserCache = undefined; Object.keys(localStorage).filter((k) => k.startsWith(P)).forEach((k) => localStorage.removeItem(k)); seed(); } };

  seed();
})(window.Bloom);

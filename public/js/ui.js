/**
 * BLOOM — UI shell & shared interactions
 * Requires: color-engine.js, i18n.js, data.js, store.js (in that order), then ui.js.
 *
 * Body attributes:
 *   data-page="home|shop|wishlist|cart|track|account"  → active navigation
 *   data-shell="none"                                   → do not inject header/footer/nav-bar
 *   data-title-key="i18n.key"                           → localized document title
 *
 * Public helpers (Bloom.ui):
 *   esc(str) · param(name) · snackbar(msg, {icon, action, onAction, duration})
 *   dialog({title, icon, body, actions:[{label, value, variant}], size, dismissible}) → Promise<value>
 *   confirm({title, body, icon, okLabel, danger}) → Promise<boolean>
 *   productCard(p, {i}) · productImage(p, {cls, eager}) · stars(rating, {lg}) · statusPill(status)
 *   flyToCart(sourceEl) · heartBurst(el) · confetti() · countUp(el, to, {prefix, duration})
 *   empty({icon, title, text, cta:{href,label,icon}}) · tabs(container, onChange)
 *   requireAuth() · requireAdmin() · openMenu(anchor, html, {align}) · closeMenus()
 *   setTheme({seed, mode}, originEvent) · logo(cls)
 */
window.Bloom = window.Bloom || {};
(function (B) {
  const t = (k, v) => B.t(k, v);
  const pick = (v) => B.i18n.pick(v);
  const db = B.db;
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const param = (n) => new URLSearchParams(location.search).get(n);

  const SEEDS = [
    { hex: '#A8546B', name: 'Bloom Rose' }, { hex: '#C2577F', name: 'Peony' }, { hex: '#7A5BA6', name: 'Lavender' },
    { hex: '#C06A45', name: 'Peach' }, { hex: '#5B7F5E', name: 'Sage' }, { hex: '#3F6E8C', name: 'Hydrangea' },
  ];

  /* ==================== Logo ==================== */
  function logo(cls = 'brand-logo') {
    const petals = [0, 72, 144, 216, 288].map((r) => `<ellipse cx="24" cy="13.5" rx="7.6" ry="10.5" transform="rotate(${r} 24 24)"/>`).join('');
    return `<svg class="${cls}" viewBox="0 0 48 48" aria-hidden="true"><g class="petals" fill="currentColor" fill-opacity="0.92">${petals}</g><circle cx="24" cy="24" r="6.2" style="fill:var(--md-sys-color-tertiary-container)"/><circle cx="24" cy="24" r="2.6" style="fill:var(--md-sys-color-tertiary)"/></svg>`;
  }

  /* ==================== Product visuals ==================== */
  function flowerArt(p) {
    const [h1, h2] = p.hue || [340, 20];
    const n = p.petals || 6;
    const seedNum = parseInt(String(p.id).replace(/\D/g, ''), 10) || 1;
    const bloom = (cx, cy, r, hue, k) => {
      const narrow = n > 9 ? 0.5 : n > 6 ? 0.7 : 1;
      let outer = '', inner = '';
      for (let i = 0; i < n; i++) {
        outer += `<ellipse cx="${cx}" cy="${cy - r * 0.55}" rx="${(r * 0.42 * narrow).toFixed(1)}" ry="${(r * 0.6).toFixed(1)}" transform="rotate(${(360 / n) * i} ${cx} ${cy})"/>`;
        inner += `<ellipse cx="${cx}" cy="${cy - r * 0.32}" rx="${(r * 0.26 * narrow).toFixed(1)}" ry="${(r * 0.38).toFixed(1)}" transform="rotate(${(360 / n) * i + 180 / n} ${cx} ${cy})"/>`;
      }
      return `<g class="bloom-head" style="animation-delay:${k * -0.4}s"><g fill="hsl(${hue} 68% 74%)">${outer}</g><g fill="hsl(${hue} 72% 64%)">${inner}</g><circle cx="${cx}" cy="${cy}" r="${(r * 0.2).toFixed(1)}" fill="hsl(${(hue + 40) % 360} 75% 48%)"/></g>`;
    };
    const heads = [
      [100, 96, 34, h1], [62 + (seedNum % 3) * 3, 128, 25, h2], [140 - (seedNum % 4) * 2, 124, 27, h1 + 12], [82, 70, 20, h2 + 10], [124, 72, 18, h1 - 10],
    ];
    const stems = heads.map(([x, y]) => `<path d="M${x} ${y} Q ${(x + 100) / 2} ${(y + 200) / 2} 100 205" stroke="hsl(130 28% 38%)" stroke-width="3" fill="none" stroke-linecap="round"/>`).join('');
    const leaves = `<g fill="hsl(135 30% 46%)"><ellipse cx="72" cy="168" rx="7" ry="18" transform="rotate(-38 72 168)"/><ellipse cx="128" cy="166" rx="7" ry="18" transform="rotate(38 128 166)"/><ellipse cx="88" cy="150" rx="5" ry="13" transform="rotate(-20 88 150)"/></g>`;
    const wrap = {
      bouquet: `<path d="M52 170 L100 250 L148 170 Q100 186 52 170Z" fill="hsl(${h1} 45% 88%)" /><path d="M64 176 L100 246 L136 176" fill="none" stroke="hsl(${h1} 40% 78%)" stroke-width="2"/><path d="M86 214 q14 10 28 0 q-6 14 -14 10 q-8 4 -14 -10z" fill="hsl(${h1} 60% 60%)"/>`,
      box: `<rect x="48" y="176" width="104" height="70" rx="12" fill="hsl(${h1} 25% 90%)"/><rect x="48" y="176" width="104" height="14" rx="7" fill="hsl(${h1} 30% 82%)"/>`,
      vase: `<path d="M74 182 Q66 214 80 246 L120 246 Q134 214 126 182 Z" fill="hsl(${h2} 30% 86%)" fill-opacity="0.95"/><ellipse cx="100" cy="182" rx="26" ry="6" fill="hsl(${h2} 30% 78%)"/>`,
      basket: `<path d="M50 180 L60 244 L140 244 L150 180 Z" fill="hsl(32 45% 62%)"/><path d="M50 180 L150 180" stroke="hsl(30 40% 48%)" stroke-width="6" stroke-linecap="round"/><path d="M58 200 H142 M60 218 H140 M62 234 H138" stroke="hsl(30 40% 52%)" stroke-width="2"/>`,
    }[p.type] || '';
    const dots = Array.from({ length: 7 }, (_, i) => `<circle cx="${(seedNum * 37 + i * 53) % 200}" cy="${(seedNum * 23 + i * 41) % 160 + 10}" r="${1.5 + (i % 3)}" fill="hsl(${h1} 60% 80%)" fill-opacity="0.7"/>`).join('');
    return `<svg class="ph-art" viewBox="0 0 200 250" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${dots}${stems}${leaves}${heads.map((h, k) => bloom(h[0], h[1], h[2], h[3], k)).join('')}${wrap}</svg>`;
  }

  function productImage(p, opts = {}) {
    const [h1, h2] = p.hue || [340, 20];
    const src = p.image ? `<img src="${esc(p.image)}" alt="${esc(pick(p.name))}" ${opts.eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" onload="this.parentNode.classList.add('loaded')" onerror="this.remove()">` : '';
    const vt = opts.vt ? ` style="--h1:${h1};--h2:${h2};view-transition-name:pimg-${p.id}"` : ` style="--h1:${h1};--h2:${h2}"`;
    return `<div class="pimg ${opts.cls || ''}"${vt}>${flowerArt(p)}${src}</div>`;
  }

  function stars(rating, opts = {}) {
    let h = '';
    for (let i = 1; i <= 5; i++) {
      const icon = rating >= i ? 'star' : rating >= i - 0.5 ? 'star_half' : 'star';
      h += `<span class="material-symbols-rounded ${rating >= i - 0.5 ? '' : 'star-empty'}">${icon}</span>`;
    }
    return `<span class="stars ${opts.lg ? 'lg' : ''}" aria-label="${rating} / 5">${h}</span>`;
  }

  const STATUS_STYLE = { awaiting_payment: ['tertiary', 'schedule'], paid: ['secondary', 'paid'], processing: ['primary', 'local_florist'], shipped: ['primary', 'local_shipping'], delivered: ['success', 'check_circle'], cancelled: ['error', 'cancel'], expired: ['error', 'timer_off'] };
  function statusPill(status) {
    const [cls, icon] = STATUS_STYLE[status] || ['', 'info'];
    return `<span class="pill ${cls}"><span class="material-symbols-rounded">${icon}</span>${esc(t('status.' + status))}</span>`;
  }

  function orderItemList(items = [], opts = {}) {
    const sizeClass = opts.compact ? 'width:48px;height:48px;' : '';
    return `<div class="order-items-list">${(items || []).map((it) => {
      const prod = db.products.get(it.productId) || { id: it.productId || 'p01', name: it.name, image: it.image || '', hue: [345, 20], petals: 6, type: 'bouquet' };
      const href = `product.html?id=${encodeURIComponent(prod.id)}`;
      const lineTotal = (it.price || prod.price || 0) * (it.qty || 1);
      return `<div class="order-item-row">
        <a href="${href}" class="order-item-thumb" style="${sizeClass}">${productImage(prod, { cls: 'square' })}</a>
        <div class="order-item-info">
          <a href="${href}" class="order-item-name body-medium">${esc(pick(it.name || prod.name))}</a>
          <div class="body-small muted">${esc(t('size.' + (it.size || 'm')))} · ${it.qty || 1} × ${B.fmt.price(it.price || prod.price || 0)}</div>
          ${it.note ? `<div class="body-small muted" style="font-style:italic">${esc(it.note)}</div>` : ''}
        </div>
        <strong class="body-medium" style="flex-shrink:0">${B.fmt.price(lineTotal)}</strong>
      </div>`;
    }).join('')}</div>`;
  }

  function productCard(p, opts = {}) {
    const st = db.reviews.stats(p.id);
    const fav = db.wishlist.has(p.id);
    const out = p.stock <= 0;
    const href = `product.html?id=${encodeURIComponent(p.id)}`;
    return `
      <article class="pcard reveal ${out ? 'out' : ''}" style="--i:${opts.i || 0}" data-id="${p.id}">
        <a href="${href}" class="pcard-media" aria-label="${esc(pick(p.name))}">${productImage(p)}</a>
        <button class="icon-btn surface pcard-fav fav-btn ${fav ? 'on' : ''}" type="button" data-wish="${p.id}" aria-pressed="${fav}" aria-label="${t('nav.wishlist')}" title="${t('nav.wishlist')}">
          <span class="material-symbols-rounded">favorite</span>
        </button>
        <div class="pcard-body">
          <a href="${href}" class="pcard-name" style="text-decoration:none">${esc(pick(p.name))}</a>
          <div class="pcard-meta">${st.count ? `${stars(st.avg)}<span>${st.avg.toFixed(1)} (${st.count})</span><span>·</span>` : ''}<span>${t('product.sold', { n: p.sold || 0 })}</span></div>
          <div class="pcard-foot">
            <div><span class="price">${B.fmt.price(p.price)}</span>${p.compareAt > p.price ? `<span class="price-old">${B.fmt.price(p.compareAt)}</span>` : ''}</div>
            <button class="icon-btn tonal pcard-add" type="button" data-add-cart="${p.id}" ${out ? 'disabled' : ''} aria-label="${t('action.addToCart')}" title="${t('action.addToCart')}">
              <span class="material-symbols-rounded">add_shopping_cart</span>
            </button>
          </div>
        </div>
      </article>`;
  }

  function empty({ icon = 'local_florist', title = '', text = '', cta } = {}) {
    return `<div class="empty reveal scale"><div class="empty-art"><span class="material-symbols-rounded">${icon}</span></div><h3>${esc(title)}</h3>${text ? `<p>${esc(text)}</p>` : ''}${cta ? `<a class="btn btn-filled" href="${cta.href}" style="margin-top:8px">${cta.icon ? `<span class="material-symbols-rounded">${cta.icon}</span>` : ''}${esc(cta.label)}</a>` : ''}</div>`;
  }

  /* ==================== Snackbar ==================== */
  let snackHost;
  function snackbar(msg, opts = {}) {
    if (!snackHost) { snackHost = document.createElement('div'); snackHost.className = 'snackbar-host'; snackHost.setAttribute('role', 'status'); snackHost.setAttribute('aria-live', 'polite'); document.body.appendChild(snackHost); }
    snackHost.querySelectorAll('.snackbar').forEach((s) => s.remove());
    const el = document.createElement('div');
    el.className = 'snackbar';
    el.innerHTML = `${opts.icon ? `<span class="material-symbols-rounded">${opts.icon}</span>` : ''}<span class="snack-text">${esc(msg)}</span>${opts.action ? `<button class="btn btn-text btn-sm" type="button">${esc(opts.action)}</button>` : ''}<button class="icon-btn sm" type="button" aria-label="${t('action.close')}" style="color:inherit"><span class="material-symbols-rounded" style="color:inherit">close</span></button>`;
    snackHost.appendChild(el);
    const close = () => { if (!el.isConnected) return; el.classList.add('closing'); el.addEventListener('animationend', () => el.remove(), { once: true }); };
    if (opts.action) el.querySelector('.btn-text').addEventListener('click', () => { opts.onAction && opts.onAction(); close(); });
    el.querySelector('.icon-btn').addEventListener('click', close);
    setTimeout(close, opts.duration || (opts.action ? 5000 : 3200));
    return close;
  }

  /* ==================== Dialog ==================== */
  function dialog({ title = '', icon = '', body = '', actions = [{ label: t('action.ok'), value: true, variant: 'text' }], size = '', dismissible = true, onOpen } = {}) {
    return new Promise((resolve) => {
      const lastFocus = document.activeElement;
      const scrim = document.createElement('div');
      scrim.className = 'scrim';
      scrim.setAttribute('data-lenis-prevent', '');
      scrim.innerHTML = `<div class="dialog ${size} ${icon ? 'has-icon' : ''}" role="dialog" aria-modal="true" aria-labelledby="dlgTitle">
        ${icon ? `<div class="dialog-icon"><span class="material-symbols-rounded">${icon}</span></div>` : ''}
        ${title ? `<h2 class="dialog-title" id="dlgTitle">${esc(title)}</h2>` : ''}
        <div class="dialog-body" data-lenis-prevent>${body}</div>
        ${actions.length ? `<div class="dialog-actions">${actions.map((a, i) => `<button type="button" class="btn btn-${a.variant || 'text'}" data-i="${i}">${a.icon ? `<span class="material-symbols-rounded">${a.icon}</span>` : ''}${esc(a.label)}</button>`).join('')}</div>` : ''}
      </div>`;
      document.body.appendChild(scrim);
      document.body.style.overflow = 'hidden';
      B.motion?.stop();
      const dlg = scrim.querySelector('.dialog');
      const close = (val) => {
        if (scrim.classList.contains('closing')) return;
        scrim.classList.add('closing');
        document.removeEventListener('keydown', onKey);
        setTimeout(() => { scrim.remove(); if (!document.querySelector('.scrim')) { document.body.style.overflow = ''; B.motion?.start(); } lastFocus && lastFocus.focus && lastFocus.focus(); }, 200);
        resolve(val);
      };
      const onKey = (e) => {
        if (e.key === 'Escape' && dismissible) close(undefined);
        if (e.key === 'Tab') {
          const f = dlg.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
          if (!f.length) return;
          if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
          else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
        }
      };
      document.addEventListener('keydown', onKey);
      scrim.addEventListener('click', (e) => { if (e.target === scrim && dismissible) close(undefined); });
      scrim.querySelectorAll('.dialog-actions button').forEach((b) => b.addEventListener('click', async () => {
        const a = actions[+b.dataset.i];
        if (a.onClick) {
          b.disabled = true;
          try {
            const r = await a.onClick(dlg, close);
            if (r === false) { b.disabled = false; return; }
          } catch (err) {
            b.disabled = false;
            throw err;
          }
        }
        close(a.value);
      }));
      const firstInput = dlg.querySelector('input, textarea, select');
      (firstInput || dlg.querySelector('.dialog-actions button:last-child') || dlg).focus?.();
      if (onOpen) onOpen(dlg, close);
    });
  }
  function confirm({ title, body = '', icon = 'help', okLabel = t('action.confirm'), danger = false } = {}) {
    return dialog({ title, icon, body: `<p>${esc(body)}</p>`, size: 'sm', actions: [{ label: t('action.cancel'), value: false }, { label: okLabel, value: true, variant: danger ? 'danger' : 'filled' }] }).then((v) => v === true);
  }

  /* ==================== Menus ==================== */
  let menuTimer = 0;
  let menuCleanup = null;
  function closeMenus() {
    clearTimeout(menuTimer);
    menuTimer = 0;
    if (menuCleanup) { menuCleanup(); menuCleanup = null; }
    document.querySelectorAll('.menu:not(.closing)').forEach((m) => { m.classList.add('closing'); m.addEventListener('animationend', () => m.remove(), { once: true }); if (m._anchor) m._anchor.setAttribute('aria-expanded', 'false'); });
  }
  function openMenu(anchor, html, opts = {}) {
    const wasOpen = anchor.getAttribute('aria-expanded') === 'true';
    closeMenus();
    if (wasOpen) return null;
    const m = document.createElement('div');
    m.className = 'menu ' + (opts.cls || '');
    m.setAttribute('role', 'menu');
    m.setAttribute('data-lenis-prevent', '');
    m.innerHTML = html;
    m._anchor = anchor;
    document.body.appendChild(m);
    const positionMenu = () => {
      if (!m.isConnected || !anchor.isConnected) { closeMenus(); return; }
      const r = anchor.getBoundingClientRect();
      const mw = m.offsetWidth;
      const mh = m.offsetHeight;
      let left = opts.align === 'left' ? r.left : r.right - mw;
      left = Math.max(8, Math.min(left, window.innerWidth - mw - 8));
      let top = r.bottom + 6;
      if (top + mh > window.innerHeight - 8 && r.top - mh - 6 >= 8) {
        top = r.top - mh - 6;
        m.style.transformOrigin = opts.align === 'left' ? 'bottom left' : 'bottom right';
      } else {
        top = Math.max(8, Math.min(top, window.innerHeight - mh - 8));
        m.style.transformOrigin = opts.align === 'left' ? 'top left' : 'top right';
      }
      m.style.left = left + 'px';
      m.style.top = top + 'px';
    };
    m._reposition = positionMenu;
    positionMenu();
    m.querySelectorAll('.list-item').forEach((li, i) => { [...li.children].forEach((c) => (c.style.animationDelay = i * 25 + 'ms')); });
    anchor.setAttribute('aria-expanded', 'true');
    const off = (e) => { if (!m.contains(e.target) && !anchor.contains(e.target)) closeMenus(); };
    let closed = false;
    let pointerAttached = false;
    let posRaf = 0;
    const onScrollOrResize = () => {
      if (closed || posRaf) return;
      posRaf = requestAnimationFrame(() => {
        posRaf = 0;
        positionMenu();
      });
    };
    window.addEventListener('scroll', onScrollOrResize, { passive: true, capture: true });
    window.addEventListener('resize', onScrollOrResize, { passive: true });
    menuCleanup = () => {
      closed = true;
      if (posRaf) cancelAnimationFrame(posRaf);
      if (pointerAttached) document.removeEventListener('pointerdown', off);
      window.removeEventListener('scroll', onScrollOrResize, { capture: true });
      window.removeEventListener('resize', onScrollOrResize);
    };
    menuTimer = setTimeout(() => {
      if (closed) return;
      document.addEventListener('pointerdown', off);
      pointerAttached = true;
    });
    return m;
  }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenus(); });

  /* ==================== Theme ==================== */
  function prefs() { return B.store.get('prefs', {}) || {}; }
  function updateModeIcons() {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    document.querySelectorAll('[data-toggle-mode] .material-symbols-rounded').forEach((ic) => {
      ic.textContent = isDark ? 'light_mode' : 'dark_mode';
    });
  }

  let themeSyncTimer = 0;
  function queuePrefSync(patch) {
    if (!db.auth.current()) return;
    clearTimeout(themeSyncTimer);
    themeSyncTimer = setTimeout(() => {
      db.api('/api/auth/profile', { method: 'PATCH', json: { preferences: patch } })
        .then((res) => {
          const cur = db.auth.current();
          if (cur && res && res.user) Object.assign(cur, res.user);
        })
        .catch(() => {});
    }, 350);
  }

  let activeThemeVt = null;
  function setTheme(patch, ev, opts = {}) {
    const p = Object.assign(prefs(), patch);
    try { localStorage.setItem('bloom.prefs', JSON.stringify(p)); } catch (_) {}
    if (!opts.skipSync && (patch.seed || patch.mode)) {
      queuePrefSync({
        ...(patch.seed ? { seed: String(p.seed).toUpperCase() } : {}),
        ...(patch.mode ? { mode: p.mode } : {}),
      });
    }
    const run = () => {
      M3ColorEngine.apply(p.seed || M3ColorEngine.DEFAULT_SEED, M3ColorEngine.resolveMode(p.mode));
      updateModeIcons();
      if (opts.onApplied) opts.onApplied();
    };
    if (opts.silent || !document.startViewTransition || reduced()) { run(); return; }

    let x = window.innerWidth / 2;
    let y = 0;
    if (ev && (ev.clientX || ev.clientY)) {
      x = ev.clientX;
      y = ev.clientY;
    } else if (ev && ev.target && ev.target.closest) {
      const btn = ev.target.closest('button, [role="button"]');
      if (btn) {
        const r = btn.getBoundingClientRect();
        x = r.left + r.width / 2;
        y = r.top + r.height / 2;
      }
    }
    const rad = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));

    if (activeThemeVt && typeof activeThemeVt.skipTransition === 'function') {
      try { activeThemeVt.skipTransition(); } catch (_) {}
    }

    document.documentElement.classList.add('theme-vt');
    try {
      const vt = document.startViewTransition(run);
      activeThemeVt = vt;
      vt.ready.then(() => {
        if (activeThemeVt !== vt) return;
        document.documentElement.animate([
          { clipPath: `circle(0px at ${x}px ${y}px)`, opacity: 0.4 },
          { opacity: 1, offset: 0.16 },
          { clipPath: `circle(${rad}px at ${x}px ${y}px)`, opacity: 1 },
        ], {
          duration: 550,
          easing: 'cubic-bezier(0.44, 0.03, 0.2, 1)',
          pseudoElement: '::view-transition-new(root)',
          fill: 'both',
        });
      }).catch(() => {});
      vt.finished.finally(() => {
        if (activeThemeVt === vt) {
          activeThemeVt = null;
          document.documentElement.classList.remove('theme-vt');
        }
      });
    } catch (err) {
      activeThemeVt = null;
      document.documentElement.classList.remove('theme-vt');
      run();
    }
  }
  function themeMenuHtml() {
    const p = prefs();
    const seed = (p.seed || M3ColorEngine.DEFAULT_SEED).toUpperCase();
    const mode = p.mode || 'light';
    return `<div class="theme-menu">
      <h5>${t('theme.title')}</h5>
      <div class="seed-grid">${SEEDS.map((s) => `<button class="seed-dot ${s.hex === seed ? 'selected' : ''}" style="--dot:${s.hex}" data-seed="${s.hex}" title="${s.name}" aria-label="${s.name}"></button>`).join('')}</div>
      <label class="custom-seed"><input type="color" value="${seed}" data-custom-seed><span>${t('theme.custom')}</span><code style="margin-inline-start:auto" class="label-medium">${seed}</code></label>
      <h5>${t('theme.mode')}</h5>
      <div class="segmented block" style="margin-bottom:12px">
        ${['light', 'dark', 'system'].map((m) => `<button type="button" class="${m === mode ? 'selected' : ''}" data-mode="${m}"><span class="material-symbols-rounded">check</span>${t('theme.' + m)}</button>`).join('')}
      </div>
      <button class="btn btn-text btn-sm" data-reset-theme type="button"><span class="material-symbols-rounded">restart_alt</span>${t('theme.reset')}</button>
    </div>`;
  }
  function openThemeMenu(anchor) {
    const m = openMenu(anchor, themeMenuHtml(), { cls: 'theme-menu-wrap' });
    if (!m) return;
    const refresh = () => { if (m.isConnected) { m.innerHTML = themeMenuHtml(); m._reposition && m._reposition(); } };
    m.addEventListener('click', (e) => {
      const s = e.target.closest('[data-seed]'); const md = e.target.closest('[data-mode]'); const rs = e.target.closest('[data-reset-theme]');
      if (s) setTheme({ seed: s.dataset.seed }, e, { onApplied: refresh });
      if (md) setTheme({ mode: md.dataset.mode }, e, { onApplied: refresh });
      if (rs) setTheme({ seed: M3ColorEngine.DEFAULT_SEED }, e, { onApplied: refresh });
    });
    m.addEventListener('input', (e) => {
      if (e.target.matches('[data-custom-seed]')) { M3ColorEngine.apply(e.target.value, M3ColorEngine.resolveMode(prefs().mode)); e.target.nextElementSibling.nextElementSibling.textContent = e.target.value.toUpperCase(); }
    });
    m.addEventListener('change', (e) => {
      if (!e.target.matches('[data-custom-seed]')) return;
      const hex = e.target.value.toUpperCase();
      setTheme({ seed: hex }, null, { silent: true });
      m.querySelectorAll('.seed-dot').forEach((d) => d.classList.toggle('selected', d.dataset.seed === hex));
    });
  }
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if ((prefs().mode || 'light') === 'system') setTheme({}); });

  /* ==================== Shell ==================== */
  const NAV_LEFT = [
    { key: 'shop', href: 'catalog.html', label: 'nav.shop', icon: 'local_florist' },
    { key: 'track', href: 'tracking.html', label: 'nav.track', icon: 'package_2' },
    { key: 'moments', href: 'index.html#matcher', label: 'nav.moments', icon: 'favorite' },
    { key: 'about', href: 'index.html#story', label: 'nav.about', icon: 'auto_stories' },
  ];
  const NAV = [{ key: 'home', href: 'index.html', label: 'nav.home', icon: 'home' }, ...NAV_LEFT];
  const page = () => document.body.dataset.page || '';

  function avatarHtml(u, cls = '') {
    if (!u) return '';
    const pref = u.preferences || {};
    const bg = /^#[0-9A-Fa-f]{6}$/.test(pref.avatarColor || '') ? pref.avatarColor : '';
    const icon = pref.avatarIcon && pref.avatarIcon !== 'initial' ? pref.avatarIcon : '';
    const style = bg ? ` style="background:${bg};color:#fff"` : '';
    const inner = icon
      ? `<span class="material-symbols-rounded" style="font-size:${cls.includes('xl') ? '36px' : cls.includes('lg') ? '26px' : '20px'}">${esc(icon)}</span>`
      : esc((u.name || '?').charAt(0));
    return `<span class="avatar ${cls}"${style}>${inner}</span>`;
  }

  function headerHtml() {
    const u = db.auth.current();
    return `
    <div class="container app-bar__inner">
      <div class="app-bar__left">
        <button class="icon-btn menu-btn" type="button" data-open-drawer aria-label="${t('nav.menu')}"><span class="material-symbols-rounded">menu</span></button>
        <nav class="app-nav" aria-label="Main">
          <span class="nav-pill" aria-hidden="true"></span>
          ${NAV_LEFT.map((n) => `<a href="${n.href}" class="${n.key === page() ? 'active' : ''}" data-i18n="${n.label}">${t(n.label)}</a>`).join('')}
        </nav>
      </div>
      <a class="brand brand-center" href="index.html" aria-label="Bloom">${logo()}<span class="brand-name">bloom</span></a>
      <div class="app-bar__actions">
        <button class="icon-btn" type="button" data-open-search aria-label="${t('action.search')}" title="${t('action.search')}"><span class="material-symbols-rounded">search</span></button>
        <button class="icon-btn lang-btn hide-mobile" type="button" data-toggle-lang aria-label="${t('action.lang')}" title="${t('action.lang')}"><span class="material-symbols-rounded">translate</span><span>${B.i18n.lang().toUpperCase()}</span></button>
        <button class="icon-btn hide-mobile" type="button" data-toggle-mode aria-label="${t('theme.mode')}" title="${t('theme.mode')}"><span class="material-symbols-rounded">${document.documentElement.getAttribute('data-theme') === 'dark' ? 'light_mode' : 'dark_mode'}</span></button>
        <button class="icon-btn" type="button" data-open-theme aria-haspopup="menu" aria-expanded="false" aria-label="${t('action.theme')}" title="${t('action.theme')}"><span class="material-symbols-rounded">palette</span></button>
        <span class="badge-wrap hide-mobile"><a class="icon-btn ${page() === 'wishlist' ? 'selected' : ''}" href="wishlist.html" aria-label="${t('nav.wishlist')}" title="${t('nav.wishlist')}" data-wish-target><span class="material-symbols-rounded ${page() === 'wishlist' ? 'fill' : ''}">favorite</span></a><span class="badge" data-badge="wish"></span></span>
        <span class="badge-wrap"><a class="icon-btn ${page() === 'cart' ? 'selected' : ''}" href="cart.html" aria-label="${t('nav.cart')}" title="${t('nav.cart')}" data-cart-target><span class="material-symbols-rounded ${page() === 'cart' ? 'fill' : ''}">shopping_bag</span></a><span class="badge" data-badge="cart"></span></span>
        ${u
          ? `<button class="account-btn" type="button" data-open-account aria-haspopup="menu" aria-expanded="false" aria-label="${t('nav.account')}">${avatarHtml(u)}</button>`
          : `<a class="icon-btn" href="login.html" aria-label="${t('nav.login')}" title="${t('nav.login')}"><span class="material-symbols-rounded">person</span></a>`}
        <a class="btn btn-filled btn-sm hide-tablet" href="catalog.html" style="margin-inline-start:4px" data-i18n="action.shopNow">${t('action.shopNow')}</a>
      </div>
    </div>`;
  }

  function accountMenuHtml() {
    const u = db.auth.current();
    if (!u) return '';
    return `<div class="menu-header">${avatarHtml(u, 'lg')}<div style="min-width:0"><div class="title-medium">${esc(u.name)}</div><div class="body-small muted" style="overflow:hidden;text-overflow:ellipsis">${esc(u.email)}</div></div></div><hr>
      <a class="list-item" href="account.html"><span class="material-symbols-rounded">space_dashboard</span><span>${t('nav.dashboard')}</span></a>
      <a class="list-item" href="orders.html"><span class="material-symbols-rounded">receipt_long</span><span>${t('nav.orders')}</span></a>
      <a class="list-item" href="wishlist.html"><span class="material-symbols-rounded">favorite</span><span>${t('nav.wishlist')}</span></a>
      <a class="list-item" href="tracking.html"><span class="material-symbols-rounded">package_2</span><span>${t('nav.track')}</span></a>
      <a class="list-item" href="account.html?tab=settings"><span class="material-symbols-rounded">tune</span><span>${t('nav.settings')}</span></a>
      ${u.role === 'admin' ? `<a class="list-item" href="admin.html"><span class="material-symbols-rounded">dashboard</span><span>${t('nav.admin')}</span></a>` : ''}
      <hr><button class="list-item" type="button" data-logout><span class="material-symbols-rounded">logout</span><span>${t('nav.logout')}</span></button>`;
  }

  function navBarHtml() {
    const u = db.auth.current();
    const items = [
      { key: 'home', href: 'index.html', icon: 'home', label: 'nav.home' },
      { key: 'shop', href: 'catalog.html', icon: 'local_florist', label: 'nav.shop' },
      { key: 'wishlist', href: 'wishlist.html', icon: 'favorite', label: 'nav.wishlist', badge: 'wish' },
      { key: 'cart', href: 'cart.html', icon: 'shopping_bag', label: 'nav.cart', badge: 'cart' },
      { key: 'account', href: u ? 'account.html' : 'login.html', icon: 'person', label: 'nav.account' },
    ];
    return items.map((n) => `<a href="${n.href}" class="${n.key === page() ? 'active' : ''}" ${n.key === 'cart' ? 'data-cart-target' : ''}><span class="nb-icon"><span class="material-symbols-rounded">${n.icon}</span>${n.badge ? `<span class="badge" data-badge="${n.badge}"></span>` : ''}</span><span data-i18n="${n.label}">${t(n.label)}</span></a>`).join('');
  }

  function footerHtml() {
    return `<div class="container">
      <div class="footer-grid">
        <div>
          <a class="brand" href="index.html" style="color:inherit">${logo()}<span class="brand-name">bloom</span></a>
          <p class="footer-tagline">Every Flower Has a Feeling.</p>
          <p class="body-medium footer-desc" style="max-width:44ch" data-i18n="footer.desc">${t('footer.desc')}</p>
          <div class="footer-socials">
            <a class="social-pill" href="https://instagram.com" target="_blank" rel="noopener" aria-label="Instagram" data-ripple><span class="material-symbols-rounded">photo_camera</span></a>
            <a class="social-pill" href="mailto:hello@bloom.id" aria-label="Email" data-ripple><span class="material-symbols-rounded">mail</span></a>
            <a class="social-pill" href="tracking.html" aria-label="Track Order" data-ripple><span class="material-symbols-rounded">local_shipping</span></a>
          </div>
        </div>
        <div><h4 data-i18n="footer.shop">${t('footer.shop')}</h4><ul>
          <li><a href="catalog.html" data-i18n="footer.allFlowers">${t('footer.allFlowers')}</a></li>
          <li><a href="catalog.html?sort=popular" data-i18n="footer.bestsellers">${t('footer.bestsellers')}</a></li>
          <li><a href="catalog.html?sort=newest" data-i18n="footer.newArrivals">${t('footer.newArrivals')}</a></li>
          ${db.FEELINGS.slice(0, 3).map((f) => `<li><a href="catalog.html?feeling=${f}" data-i18n="feeling.${f}">${t('feeling.' + f)}</a></li>`).join('')}
        </ul></div>
        <div><h4 data-i18n="footer.help">${t('footer.help')}</h4><ul>
          <li><a href="tracking.html" data-i18n="footer.track">${t('footer.track')}</a></li>
          <li><a href="index.html#faq" data-i18n="footer.faq">${t('footer.faq')}</a></li>
          <li><a href="index.html#faq" data-i18n="footer.payment">${t('footer.payment')}</a></li>
          <li><a href="index.html#faq" data-i18n="footer.shipping">${t('footer.shipping')}</a></li>
        </ul></div>
        <div><h4 data-i18n="footer.company">${t('footer.company')}</h4><ul>
          <li><a href="index.html#story" data-i18n="footer.story">${t('footer.story')}</a></li>
          <li><a href="index.html#values" data-i18n="footer.values">${t('footer.values')}</a></li>
          <li><a href="mailto:hello@bloom.id">hello@bloom.id</a></li>
          <li><a href="https://instagram.com" target="_blank" rel="noopener">@bloom.florist</a></li>
        </ul></div>
      </div>
      <div class="footer-bottom">
        <div data-i18n-html="footer.rights">${t('footer.rights', { y: new Date().getFullYear() })}</div>
        <div class="pay-logos"><span>BCA</span><span>Mandiri</span><span>GoPay</span><span>OVO</span><span>DANA</span><span>QRIS</span><span>VISA</span></div>
      </div>
    </div>`;
  }

  function openDrawer() {
    const u = db.auth.current();
    const scrim = document.createElement('div'); scrim.className = 'drawer-scrim';
    const d = document.createElement('nav'); d.className = 'drawer'; d.setAttribute('data-lenis-prevent', ''); d.setAttribute('aria-label', t('nav.menu'));
    d.innerHTML = `<a class="brand" href="index.html">${logo()}<span class="brand-name">bloom</span></a>
      <div class="drawer-label">${t('nav.explore')}</div>
      ${NAV.map((n) => `<a href="${n.href}" class="${n.key === page() ? 'active' : ''}"><span class="material-symbols-rounded">${n.icon}</span>${t(n.label)}</a>`).join('')}
      <div class="drawer-label">${t('nav.myAccount')}</div>
      <a href="wishlist.html" class="${page() === 'wishlist' ? 'active' : ''}"><span class="material-symbols-rounded">favorite</span>${t('nav.wishlist')}</a>
      <a href="cart.html" class="${page() === 'cart' ? 'active' : ''}"><span class="material-symbols-rounded">shopping_bag</span>${t('nav.cart')}</a>
      ${u ? `<a href="account.html"><span class="material-symbols-rounded">space_dashboard</span>${t('nav.dashboard')}</a><a href="orders.html"><span class="material-symbols-rounded">receipt_long</span>${t('nav.orders')}</a><a href="account.html?tab=settings"><span class="material-symbols-rounded">tune</span>${t('nav.settings')}</a>${u.role === 'admin' ? `<a href="admin.html"><span class="material-symbols-rounded">dashboard</span>${t('nav.admin')}</a>` : ''}<a href="#" data-logout><span class="material-symbols-rounded">logout</span>${t('nav.logout')}</a>`
        : `<a href="login.html"><span class="material-symbols-rounded">login</span>${t('nav.login')}</a><a href="register.html"><span class="material-symbols-rounded">person_add</span>${t('nav.register')}</a>`}
      <div class="drawer-label">${t('action.lang')}</div>
      <div style="padding:0 16px"><div class="segmented block">${['id', 'en'].map((l) => `<button type="button" class="${B.i18n.lang() === l ? 'selected' : ''}" data-set-lang="${l}"><span class="material-symbols-rounded">check</span>${l === 'id' ? 'Indonesia' : 'English'}</button>`).join('')}</div></div>`;
    document.body.append(scrim, d);
    B.motion?.stop();
    d.querySelectorAll('a').forEach((a, i) => { a.style.animation = `menu-item-in 400ms ${80 + i * 30}ms var(--md-sys-motion-easing-emphasized-decelerate) backwards`; });
    const close = () => {
      if (d.classList.contains('closing')) return;
      document.removeEventListener('keydown', onKey);
      d.classList.add('closing');
      scrim.classList.add('closing');
      scrim.style.animation = 'fade-out 220ms forwards';
      setTimeout(() => { d.remove(); scrim.remove(); B.motion?.start(); }, 220);
    };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    scrim.addEventListener('click', close);
    d.addEventListener('click', (e) => {
      const l = e.target.closest('[data-set-lang]');
      if (l) { B.i18n.setLang(l.dataset.setLang); close(); }
      if (e.target.closest('[data-logout]')) close();
    });
    document.addEventListener('keydown', onKey);
  }

  /* ==================== Search ==================== */
  function openSearch() {
    const v = document.createElement('div');
    v.className = 'search-view';
    v.setAttribute('data-lenis-prevent', '');
    v.innerHTML = `<div class="search-panel" role="dialog" aria-label="${t('action.search')}">
      <form class="search-bar" action="catalog.html">
        <button class="icon-btn" type="button" data-close aria-label="${t('action.back')}"><span class="material-symbols-rounded">arrow_back</span></button>
        <input name="q" type="search" autocomplete="off" placeholder="${t('search.placeholder')}" aria-label="${t('action.search')}">
        <button class="icon-btn" type="submit" aria-label="${t('action.search')}"><span class="material-symbols-rounded">search</span></button>
      </form>
      <div class="search-results"></div></div>`;
    document.body.appendChild(v);
    B.motion?.stop();
    const input = v.querySelector('input');
    const res = v.querySelector('.search-results');
    const close = () => { v.classList.add('closing'); setTimeout(() => { v.remove(); B.motion?.start(); }, 200); };
    const popular = () => {
      res.innerHTML = `<div class="label-large muted" style="padding:8px 16px">${t('search.popular')}</div><div class="chip-row" style="padding:4px 16px 12px">${['mawar', 'rose', 'sunflower', 'peony', 'lavender', 'tulip'].map((q) => `<button class="chip" type="button" data-q="${q}"><span class="material-symbols-rounded">trending_up</span>${q}</button>`).join('')}</div>
        <div class="label-large muted" style="padding:8px 16px">${t('nav.moments')}</div><div class="chip-row" style="padding:4px 16px 12px">${db.FEELINGS.map((f) => `<a class="chip" href="catalog.html?feeling=${f}">${t('feeling.' + f)}</a>`).join('')}</div>`;
    };
    const render = () => {
      const q = input.value.trim();
      if (!q) return popular();
      const r = db.products.search(q);
      if (!r.length) { res.innerHTML = `<div class="empty" style="padding:32px"><span class="material-symbols-rounded" style="font-size:40px;color:var(--md-sys-color-outline)">search_off</span><p>${esc(t('search.empty', { q }))}</p><p class="body-small">${t('search.hint')}</p></div>`; return; }
      res.innerHTML = r.slice(0, 6).map((p, i) => `<a class="list-item" style="--i:${i}" href="product.html?id=${p.id}"><span class="search-thumb">${productImage(p, { cls: 'square' })}</span><span class="li-text"><span>${esc(pick(p.name))}</span><span class="li-sub">${t('feeling.' + p.feeling)} · ${B.fmt.price(p.price)}</span></span><span class="material-symbols-rounded">north_west</span></a>`).join('')
        + `<a class="list-item" href="catalog.html?q=${encodeURIComponent(q)}"><span class="material-symbols-rounded">search</span><span class="li-text" style="color:var(--md-sys-color-primary)">${esc(t('search.seeAll', { q }))}</span></a>`;
    };
    popular();
    let searchDebounce = 0;
    input.addEventListener('input', () => {
      clearTimeout(searchDebounce);
      if (!input.value.trim()) { popular(); return; }
      searchDebounce = setTimeout(render, 75);
    });
    v.addEventListener('click', (e) => { if (e.target === v || e.target.closest('[data-close]')) close(); const c = e.target.closest('[data-q]'); if (c) { input.value = c.dataset.q; render(); input.focus(); } });
    v.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
    setTimeout(() => input.focus(), 50);
  }

  /* ==================== Badges ==================== */
  function updateBadges(bump) {
    const c = db.cart.count();
    const w = db.wishlist.ids().length;
    document.querySelectorAll('[data-badge="cart"]').forEach((b) => { const prev = b.textContent; b.textContent = c ? (c > 99 ? '99+' : c) : ''; b.dataset.count = c; if (bump === 'cart' && prev !== b.textContent) { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); } });
    document.querySelectorAll('[data-badge="wish"]').forEach((b) => { const prev = b.textContent; b.textContent = w ? w : ''; b.dataset.count = w; if (bump === 'wish' && prev !== b.textContent) { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); } });
  }

  /* ==================== Motion helpers ==================== */
  function visibleTarget(sel) { return [...document.querySelectorAll(sel)].find((el) => el.offsetParent !== null && el.getBoundingClientRect().width > 0); }

  function flyToCart(source) {
    const target = visibleTarget('[data-cart-target]');
    if (!source || !target || reduced()) return Promise.resolve();
    const card = source.closest('.pcard, [data-fly-source]');
    const img = card ? card.querySelector('.pimg') : null;
    const s = (img || source).getBoundingClientRect();
    const e = target.getBoundingClientRect();
    const dot = document.createElement('div');
    dot.className = 'fly-dot';
    if (img) dot.appendChild(img.cloneNode(true)).style.cssText += ';width:100%;height:100%;aspect-ratio:auto';
    document.body.appendChild(dot);
    const size = 44;
    const sx = s.left + s.width / 2 - size / 2, sy = s.top + s.height / 2 - size / 2;
    const ex = e.left + e.width / 2 - size / 2, ey = e.top + e.height / 2 - size / 2;
    const mx = (sx + ex) / 2, my = Math.min(sy, ey) - 120;
    const anim = dot.animate([
      { transform: `translate(${sx}px, ${sy}px) scale(${Math.min(3, s.width / size)})`, borderRadius: '24px', opacity: 1 },
      { transform: `translate(${mx}px, ${my}px) scale(1.1) rotate(-12deg)`, borderRadius: '50%', opacity: 1, offset: 0.5 },
      { transform: `translate(${ex}px, ${ey}px) scale(0.3) rotate(10deg)`, borderRadius: '50%', opacity: 0.6 },
    ], { duration: 800, easing: 'cubic-bezier(0.3, 0, 0.2, 1)' });
    return anim.finished.then(() => {
      dot.remove();
      target.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.3) rotate(-10deg)' }, { transform: 'scale(1)' }], { duration: 450, easing: 'cubic-bezier(0.42, 1.67, 0.21, 0.9)' });
    });
  }

  function heartBurst(el) {
    if (reduced()) return;
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    for (let i = 0; i < 10; i++) {
      const h = document.createElement('span');
      h.className = 'material-symbols-rounded heart-particle fill';
      h.textContent = i % 3 ? 'favorite' : 'local_florist';
      document.body.appendChild(h);
      const a = (Math.PI * 2 * i) / 10 + Math.random() * 0.4;
      const d = 34 + Math.random() * 34;
      h.animate([
        { transform: `translate(${cx - 9}px, ${cy - 9}px) scale(0.3)`, opacity: 1 },
        { transform: `translate(${cx - 9 + Math.cos(a) * d}px, ${cy - 9 + Math.sin(a) * d}px) scale(${0.6 + Math.random() * 0.6}) rotate(${Math.random() * 90 - 45}deg)`, opacity: 0 },
      ], { duration: 700 + Math.random() * 300, easing: 'cubic-bezier(0.05, 0.7, 0.1, 1)' }).finished.then(() => h.remove());
    }
  }

  function confetti(opts = {}) {
    if (reduced()) return;
    const c = document.createElement('canvas');
    c.className = 'confetti-canvas';
    document.body.appendChild(c);
    const ctx = c.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    c.width = innerWidth * dpr; c.height = innerHeight * dpr; ctx.scale(dpr, dpr);
    const cs = getComputedStyle(document.documentElement);
    const colors = ['--md-sys-color-primary', '--md-sys-color-tertiary', '--md-sys-color-primary-container', '--md-sys-color-tertiary-container', '--md-sys-color-secondary'].map((v) => cs.getPropertyValue(v).trim());
    const N = opts.count || 140;
    const parts = Array.from({ length: N }, () => ({
      x: innerWidth / 2 + (Math.random() - 0.5) * 200, y: innerHeight * 0.45,
      vx: (Math.random() - 0.5) * 16, vy: -Math.random() * 16 - 6, r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3,
      w: 8 + Math.random() * 8, h: 12 + Math.random() * 10, c: colors[Math.floor(Math.random() * colors.length)], sway: Math.random() * 10,
    }));
    let frame = 0;
    (function tick() {
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      parts.forEach((p) => {
        p.vy += 0.35; p.vx *= 0.985; p.x += p.vx + Math.sin((frame + p.sway * 10) / 12) * 0.8; p.y += p.vy; p.r += p.vr;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c;
        ctx.beginPath(); ctx.ellipse(0, 0, p.w / 2, p.h / 2, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      });
      frame++;
      if (frame < 220) requestAnimationFrame(tick); else c.remove();
    })();
  }

  function countUp(el, to, { prefix = '', suffix = '', duration = 1200, format } = {}) {
    if (reduced()) { el.textContent = prefix + (format ? format(to) : to) + suffix; return; }
    const start = performance.now();
    (function step(now) {
      const p = Math.min(1, (now - start) / duration);
      const e = 1 - Math.pow(1 - p, 4);
      const v = Math.round(to * e);
      el.textContent = prefix + (format ? format(v) : v.toLocaleString('id-ID')) + suffix;
      if (p < 1) requestAnimationFrame(step);
    })(start);
  }

  function tabs(container, onChange) {
    const ind = container.querySelector('.tab-indicator') || container.appendChild(Object.assign(document.createElement('span'), { className: 'tab-indicator' }));
    const move = () => { const a = container.querySelector('.tab.active'); if (!a) return; const label = a.querySelector('.tab-label') || a; const r = label.getBoundingClientRect(); const cr = container.getBoundingClientRect(); ind.style.left = r.left - cr.left + container.scrollLeft + 'px'; ind.style.width = r.width + 'px'; };
    container.addEventListener('click', (e) => {
      const b = e.target.closest('.tab'); if (!b) return;
      container.querySelectorAll('.tab').forEach((x) => { x.classList.toggle('active', x === b); x.setAttribute('aria-selected', x === b); });
      move(); onChange && onChange(b.dataset.tab, b);
    });
    window.addEventListener('resize', move);
    document.addEventListener('bloom:langchange', () => setTimeout(move));
    requestAnimationFrame(move);
    return { move };
  }

  /* ==================== Reveal on scroll (once) ==================== */
  const observedReveal = new WeakSet();
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) {
        en.target.classList.add('in');
        io.unobserve(en.target);
      }
    });
  }, { threshold: 0.06, rootMargin: '0px 0px -24px 0px' }) : null;
  function observeReveal(root = document) {
    if (!root) return;
    const track = (el) => {
      if (observedReveal.has(el)) return;
      observedReveal.add(el);
      if (io && !reduced()) io.observe(el);
      else el.classList.add('in');
    };
    if (root.nodeType === 1 && root.classList && root.classList.contains('reveal')) track(root);
    if (root.querySelectorAll) root.querySelectorAll('.reveal').forEach(track);
  }

  /* ==================== Guards & Interactive Auth Gate ==================== */
  function promptAuth({ reason = 'default', initialMode = 'login', onSuccess } = {}) {
    const descKey = reason === 'cart' ? 'auth.modalCart' : reason === 'wish' ? 'auth.modalWish' : reason === 'checkout' ? 'auth.modalCheckout' : 'auth.modalDefault';
    const nextUrl = encodeURIComponent(location.pathname.split('/').pop() + location.search);
    return new Promise((resolve) => {
      let mode = initialMode;
      dialog({
        title: t('auth.modalTitle'),
        icon: 'account_circle',
        size: 'sm',
        body: `<div class="stack" style="gap:14px">
          <p class="body-medium muted">${esc(t(descKey))}</p>
          <div class="segmented block" id="authModalTabs">
            <button type="button" class="${mode === 'login' ? 'selected' : ''}" data-auth-tab="login"><span class="material-symbols-rounded">check</span>${esc(t('auth.tabLogin'))}</button>
            <button type="button" class="${mode === 'register' ? 'selected' : ''}" data-auth-tab="register"><span class="material-symbols-rounded">check</span>${esc(t('auth.tabRegister'))}</button>
          </div>
          <div id="authModalErr" class="body-small" style="color:var(--md-sys-color-error);min-height:18px" hidden></div>
          <form id="authModalForm" class="stack" style="gap:12px">
            <div class="field" id="amNameWrap" ${mode === 'login' ? 'hidden' : ''}><div class="field-box"><input id="amName" type="text" maxlength="100" autocomplete="name" placeholder=" "><label for="amName">${esc(t('auth.name'))}</label></div></div>
            <div class="field"><div class="field-box"><input id="amEmail" type="email" required maxlength="160" autocomplete="email" placeholder=" "><label for="amEmail">${esc(t('auth.email'))}</label></div></div>
            <div class="field" id="amPhoneWrap" ${mode === 'login' ? 'hidden' : ''}><div class="field-box"><input id="amPhone" type="tel" inputmode="tel" maxlength="30" pattern="[0-9+\\-\\s()]{4,30}" data-input-kind="phone" autocomplete="tel" placeholder=" "><label for="amPhone">${esc(t('auth.phone'))}</label></div></div>
            <div class="field has-trail"><div class="field-box"><input id="amPass" type="password" required minlength="6" maxlength="128" placeholder=" "><label for="amPass">${esc(t('auth.password'))}</label><button type="button" class="icon-btn sm trail" data-toggle-pass aria-label="${esc(t('auth.showPass'))}" aria-pressed="false"><span class="material-symbols-rounded">visibility</span></button></div></div>
            <button type="submit" class="btn btn-filled btn-lg btn-block" id="amSubmitBtn" data-ripple>${esc(mode === 'login' ? t('nav.login') : t('nav.register'))}</button>
          </form>
          <div class="row row-between body-small">
            <a id="amFullLogin" href="login.html?next=${nextUrl}">${esc(t('auth.openFull'))}: ${esc(t('nav.login'))}</a>
            <a id="amFullReg" href="register.html?next=${nextUrl}">${esc(t('nav.register'))}</a>
          </div>
        </div>`,
        actions: [{ label: t('action.cancel'), value: null }],
        onOpen: (dlg, close) => {
          const tabsWrap = dlg.querySelector('#authModalTabs');
          const form = dlg.querySelector('#authModalForm');
          const nameWrap = dlg.querySelector('#amNameWrap');
          const phoneWrap = dlg.querySelector('#amPhoneWrap');
          const nameEl = dlg.querySelector('#amName');
          const emailEl = dlg.querySelector('#amEmail');
          const phoneEl = dlg.querySelector('#amPhone');
          const passEl = dlg.querySelector('#amPass');
          const submitBtn = dlg.querySelector('#amSubmitBtn');
          const errEl = dlg.querySelector('#authModalErr');

          function setMode(next) {
            mode = next;
            errEl.hidden = true;
            tabsWrap.querySelectorAll('button').forEach((b) => b.classList.toggle('selected', b.dataset.authTab === mode));
            nameWrap.hidden = mode === 'login';
            phoneWrap.hidden = mode === 'login';
            nameEl.required = mode === 'register';
            phoneEl.required = mode === 'register';
            submitBtn.textContent = mode === 'login' ? t('nav.login') : t('nav.register');
            setTimeout(() => (mode === 'register' ? nameEl : emailEl).focus(), 30);
          }
          setMode(mode);

          tabsWrap.addEventListener('click', (e) => {
            const b = e.target.closest('[data-auth-tab]');
            if (b) setMode(b.dataset.authTab);
          });

          form.addEventListener('submit', async (e) => {
            e.preventDefault();
            errEl.hidden = true;
            const email = emailEl.value.trim();
            const pass = passEl.value;
            submitBtn.disabled = true;
            try {
              let res;
              if (mode === 'login') {
                res = await db.auth.login(email, pass);
                if (!res.ok) { errEl.textContent = res.status === 429 ? res.message : t('auth.badCreds'); errEl.hidden = false; return; }
              } else {
                if (pass.length < 6) { errEl.textContent = t('auth.passMin'); errEl.hidden = false; return; }
                res = await db.auth.register({ name: nameEl.value, email, phone: phoneEl.value, password: pass });
                if (!res.ok) { errEl.textContent = res.error === 'exists' ? t('auth.emailExists') : (res.message || t('common.required')); errEl.hidden = false; return; }
              }
              close(res.user);
              snackbar(t('auth.hello', { name: res.user.name }), { icon: 'verified_user' });
              if (onSuccess) setTimeout(() => onSuccess(res.user), 160);
              resolve(res.user);
            } finally {
              submitBtn.disabled = false;
            }
          });
        },
      }).then((val) => {
        if (!val) resolve(null);
      });
    });
  }

  function authGate({ reason = 'default', next } = {}) {
    const descKey = reason === 'cart' ? 'auth.modalCart' : reason === 'wish' ? 'auth.modalWish' : reason === 'checkout' ? 'auth.modalCheckout' : 'auth.modalDefault';
    const nextUrl = encodeURIComponent(next || (location.pathname.split('/').pop() + location.search));
    const icon = reason === 'wish' ? 'favorite' : reason === 'cart' ? 'shopping_bag' : 'lock';
    return `<div class="empty reveal scale">
      <div class="empty-art"><span class="material-symbols-rounded">${icon}</span></div>
      <h3>${esc(t('auth.modalTitle'))}</h3>
      <p>${esc(t(descKey))}</p>
      <div class="row row-wrap" style="justify-content:center;gap:10px;margin-top:8px">
        <button type="button" class="btn btn-filled btn-lg" data-open-auth data-reason="${esc(reason)}" data-ripple><span class="material-symbols-rounded">login</span><span>${esc(t('nav.login'))} / ${esc(t('nav.register'))}</span></button>
        <a class="btn btn-outlined btn-lg" href="login.html?next=${nextUrl}">${esc(t('auth.openFull'))}</a>
      </div>
    </div>`;
  }

  function requireAuth() {
    const u = db.auth.current();
    if (!u) { location.replace('login.html?next=' + encodeURIComponent(location.pathname.split('/').pop() + location.search)); return null; }
    return u;
  }
  function requireAdmin() {
    const u = db.auth.current();
    if (!u || u.role !== 'admin') { location.replace('login.html?next=admin.html'); return null; }
    return u;
  }

  /* ==================== Init ==================== */
  let cachedAppBar = null;
  let lastAppBarScrolled = null;
  function syncAppBar(y = window.scrollY) {
    if (!cachedAppBar || !cachedAppBar.isConnected) cachedAppBar = document.querySelector('.app-bar');
    if (!cachedAppBar) return;
    const scrolled = y > 8;
    if (scrolled !== lastAppBarScrolled) {
      lastAppBarScrolled = scrolled;
      cachedAppBar.classList.toggle('scrolled', scrolled);
    }
  }

  function renderShell({ footer = true } = {}) {
    if (document.body.dataset.shell === 'none' || document.body.dataset.shell === 'admin') return;
    let header = document.querySelector('header.app-bar');
    if (!header) { header = document.createElement('header'); header.className = 'app-bar'; document.body.prepend(header); }
    header.innerHTML = headerHtml();
    cachedAppBar = header;
    lastAppBarScrolled = null;
    syncAppBar(window.scrollY);
    let nb = document.querySelector('nav.nav-bar');
    if (!nb) { nb = document.createElement('nav'); nb.className = 'nav-bar'; nb.setAttribute('aria-label', 'Bottom'); document.body.appendChild(nb); }
    nb.innerHTML = navBarHtml();
    document.body.classList.add('has-nav-bar');
    if (footer && document.body.dataset.footer !== 'none') {
      let f = document.querySelector('footer.footer');
      if (!f) { f = document.createElement('footer'); f.className = 'footer'; const main = document.querySelector('main'); main ? main.after(f) : document.body.appendChild(f); }
      f.innerHTML = footerHtml();
    }
    setupNavPill();
    updateBadges();
  }

  function setupNavPill() {
    const nav = document.querySelector('.app-nav');
    if (!nav) return;
    const pill = nav.querySelector('.nav-pill');
    const place = (a, instant) => {
      if (!a) { pill.style.opacity = 0; return; }
      if (instant) pill.style.transition = 'none';
      pill.style.opacity = 1; pill.style.left = a.offsetLeft + 'px'; pill.style.width = a.offsetWidth + 'px';
      if (instant) requestAnimationFrame(() => (pill.style.transition = ''));
    };
    const active = () => nav.querySelector('a.active');
    requestAnimationFrame(() => place(active(), true));
    nav.querySelectorAll('a').forEach((a) => a.addEventListener('mouseenter', () => place(a)));
    nav.addEventListener('mouseleave', () => place(active()));
  }

  const RIPPLE_SEL = '[data-ripple], .btn, .icon-btn, .chip, .fab, .tab, .segmented button, .list-item, .drawer a, .nav-bar a, .nb-icon, .stepper button, .seed-dot';
  document.addEventListener('pointerdown', (e) => {
    let el = e.target.closest(RIPPLE_SEL);
    if (!el) return;
    if (el.matches('.nav-bar a')) el = el.querySelector('.nb-icon');
    if (!el || el.disabled) return;
    const r = el.getBoundingClientRect();
    const size = Math.hypot(r.width, r.height) * 2;
    const w = document.createElement('span');
    w.className = 'md-ripple';
    w.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px`;
    el.appendChild(w);
    w.addEventListener('animationend', () => w.remove(), { once: true });
  });

  async function triggerWishlist(el, id) {
    try {
      const on = await db.wishlist.toggle(id);
      document.querySelectorAll(`[data-wish="${id}"]`).forEach((b) => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); });
      if (on && el) heartBurst(el);
      updateBadges('wish');
      snackbar(t(on ? 'wish.added' : 'wish.removed'), { icon: on ? 'favorite' : 'heart_minus', action: on ? t('cart.view') : t('action.undo'), onAction: async () => { if (on) navigate('wishlist.html'); else { await db.wishlist.toggle(id); document.querySelectorAll(`[data-wish="${id}"]`).forEach((b) => b.classList.add('on')); updateBadges('wish'); } } });
    } catch (err) {
      snackbar(err.message || t('common.error'), { icon: 'error' });
    }
  }

  async function triggerAddCart(el, id, opts = {}) {
    const p = db.products.get(id);
    const r = await db.cart.add(id, opts);
    if (!r.ok) {
      if (r.error === 'auth') return promptAuth({ reason: 'cart', onSuccess: () => triggerAddCart(el, id, opts) });
      return snackbar(t('cart.outOfStock'), { icon: 'error' });
    }
    if (el) {
      el.classList.add('added');
      const ic = el.querySelector('.material-symbols-rounded'); const old = ic && ic.textContent;
      if (ic) ic.textContent = 'check';
      setTimeout(() => { el.classList.remove('added'); if (ic) ic.textContent = old; }, 1400);
      flyToCart(el).then(() => updateBadges('cart'));
    }
    if (!el || reduced()) updateBadges('cart');
    snackbar(t('cart.added', { name: pick(p.name) }), { icon: 'shopping_bag', action: t('cart.view'), onAction: () => navigate('cart.html') });
  }

  document.addEventListener('input', (e) => {
    const el = e.target;
    if (!el || !el.dataset || !el.dataset.inputKind) return;
    const kind = el.dataset.inputKind;
    let next = el.value;
    if (kind === 'phone') next = next.replace(/[^0-9+\-\s()]/g, '');
    else if (kind === 'digits') next = next.replace(/\D/g, '');
    else if (kind === 'upper') next = next.toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (next !== el.value) {
      const pos = el.selectionStart;
      el.value = next;
      if (typeof pos === 'number') {
        try { el.setSelectionRange(Math.max(0, pos - 1), Math.max(0, pos - 1)); } catch (_) {}
      }
    }
  });

  document.addEventListener('click', async (e) => {
    const q = (s) => e.target.closest(s);
    let el;
    if ((el = q('[data-toggle-pass]'))) {
      const box = el.closest('.field-box');
      const input = box && box.querySelector('input');
      if (input) {
        const show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        el.setAttribute('aria-pressed', String(show));
        el.setAttribute('aria-label', t(show ? 'auth.hidePass' : 'auth.showPass'));
        const ic = el.querySelector('.material-symbols-rounded');
        if (ic) ic.textContent = show ? 'visibility_off' : 'visibility';
      }
      return;
    }
    if ((el = q('[data-open-drawer]'))) return openDrawer();
    if ((el = q('[data-open-search]'))) return openSearch();
    if ((el = q('[data-open-auth]'))) return promptAuth({ reason: el.dataset.reason || 'default' });
    if ((el = q('[data-toggle-mode]'))) {
      const cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
      return setTheme({ mode: cur === 'dark' ? 'light' : 'dark' }, e);
    }
    if ((el = q('[data-open-theme]'))) return openThemeMenu(el);
    if ((el = q('[data-toggle-lang]'))) return B.i18n.setLang(B.i18n.lang() === 'id' ? 'en' : 'id');
    if ((el = q('[data-open-account]'))) return openMenu(el, accountMenuHtml());
    if ((el = q('[data-logout]'))) {
      e.preventDefault(); closeMenus();
      await db.auth.logout();
      snackbar(t('auth.loggedOut'), { icon: 'waving_hand' });
      if (['account', 'admin', 'cart', 'wishlist'].includes(page()) || document.body.dataset.authRequired) setTimeout(() => navigate('index.html'), 600);
      return;
    }
    if ((el = q('[data-wish]'))) {
      e.preventDefault(); e.stopPropagation();
      const id = el.dataset.wish;
      if (!db.auth.current()) {
        return promptAuth({
          reason: 'wish',
          onSuccess: () => {
            if (!db.wishlist.has(id)) triggerWishlist(el, id);
            else snackbar(t('wish.added'), { icon: 'favorite', action: t('cart.view'), onAction: () => navigate('wishlist.html') });
          },
        });
      }
      return triggerWishlist(el, id);
    }
    if ((el = q('[data-add-cart]'))) {
      e.preventDefault(); e.stopPropagation();
      const id = el.dataset.addCart;
      const opts = { size: el.dataset.size || 'm', qty: +el.dataset.qty || 1 };
      if (!db.auth.current()) return promptAuth({ reason: 'cart', onSuccess: () => triggerAddCart(el, id, opts) });
      return triggerAddCart(el, id, opts);
    }
  });

  document.addEventListener('bloom:change', (e) => {
    const k = e.detail.key || '';
    if (k.startsWith('cart') || k.startsWith('wishlist') || k === 'session') updateBadges();
    if (k === 'session') {
      renderShell({ footer: false });
      B.i18n.apply(document.querySelector('header.app-bar'));
      document.querySelectorAll('[data-wish]').forEach((b) => {
        const on = db.wishlist.has(b.dataset.wish);
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on);
      });
    }
  });
  document.addEventListener('bloom:langchange', (e) => {
    renderShell();
    if (e.detail && !e.detail.silentSync && e.detail.lang) {
      queuePrefSync({ lang: e.detail.lang });
    }
  });

  window.addEventListener('scroll', () => syncAppBar(window.scrollY), { passive: true });

  // Coalesced, subtree-filtered observer for dynamically inserted .reveal elements
  const mutQueue = new Set();
  let mutRaf = 0;
  function flushRevealQueue() {
    mutRaf = 0;
    mutQueue.forEach((el) => { if (el.isConnected) observeReveal(el); });
    mutQueue.clear();
  }
  new MutationObserver((muts) => {
    for (const m of muts) for (const n of m.addedNodes) {
      if (n.nodeType !== 1) continue;
      const cl = n.classList;
      if (cl.contains('md-ripple') || cl.contains('mask-line') || cl.contains('page-transition') || cl.contains('heart-particle') || cl.contains('fly-dot') || cl.contains('confetti-canvas')) continue;
      if (n.tagName === 'SCRIPT' || n.tagName === 'STYLE') continue;
      if (cl.contains('reveal') && !cl.contains('in')) mutQueue.add(n);
      else if (n.firstElementChild && n.querySelector('.reveal:not(.in)')) mutQueue.add(n);
    }
    if (mutQueue.size && !mutRaf) mutRaf = requestAnimationFrame(flushRevealQueue);
  }).observe(document.documentElement, { childList: true, subtree: true });

  function navigate(url) {
    if (!url) return;
    if (B.motion && typeof B.motion.navigateTo === 'function') {
      B.motion.navigateTo(url);
      return;
    }
    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      location.href = url;
      return;
    }
    window.__bloomPendingNav = String(url);
    ensureMotionLoaded();
    clearTimeout(window.__bloomPendingNavTimer);
    window.__bloomPendingNavTimer = setTimeout(() => {
      if (window.__bloomPendingNav && !(B.motion && typeof B.motion.navigateTo === 'function')) {
        const pending = window.__bloomPendingNav;
        window.__bloomPendingNav = '';
        try {
          if (typeof sessionStorage !== 'undefined') {
            sessionStorage.setItem('bloom.pt', JSON.stringify({ at: Date.now(), to: pending }));
          }
        } catch (_) {}
        location.href = pending;
      }
    }, 650);
  }

  document.addEventListener('click', (e) => {
    if (B.motion && typeof B.motion.navigateTo === 'function') return;
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest('a[href]');
    if (!a) return;
    const raw = (a.getAttribute('href') || '').trim();
    if (!raw || raw.startsWith('#') || raw.startsWith('javascript:')) return;
    if (a.hasAttribute('download') || a.getAttribute('data-no-transition') !== null) return;
    const tgt = (a.getAttribute('target') || '').trim().toLowerCase();
    if (tgt && tgt !== '_self') return;
    let dest;
    try { dest = new URL(a.href, window.location.href); } catch (_) { return; }
    if (!['http:', 'https:', 'file:'].includes(dest.protocol)) return;
    if (dest.protocol !== window.location.protocol) return;
    if (dest.protocol !== 'file:' && dest.host !== window.location.host) return;
    const norm = (p) => (p || '/').replace(/\/index\.html$/i, '/') || '/';
    if (norm(dest.pathname) === norm(window.location.pathname) && dest.search === window.location.search && dest.hash) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    e.preventDefault();
    navigate(dest.href);
  });

  function ensureMotionLoaded() {
    if (!document.querySelector('script[src*="motion.js"]')) {
      const ms = document.createElement('script');
      ms.src = 'js/motion.js';
      ms.async = false;
      document.body.appendChild(ms);
    }
  }

  async function init() {
    ensureMotionLoaded();
    await db.ready;
    renderShell();
    B.i18n.apply();
    observeReveal();
    if (B.motion && typeof B.motion.alignHash === 'function') {
      requestAnimationFrame(() => B.motion.alignHash({ immediate: true }));
    }
  }
  if (document.body) ensureMotionLoaded();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

  B.ui = { esc, param, navigate, syncAppBar, snackbar, dialog, confirm, avatarHtml, productCard, productImage, flowerArt, stars, statusPill, orderItemList, flyToCart, heartBurst, confetti, countUp, empty, tabs, observeReveal, promptAuth, authGate, requireAuth, requireAdmin, openMenu, closeMenus, setTheme, logo, updateBadges, openSearch, SEEDS };
})(window.Bloom);

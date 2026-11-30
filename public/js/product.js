/**
 * BLOOM — Product Detail & Reviews
 */
(function (B) {
  const { db, ui, t, i18n, fmt } = B;
  const pick = i18n.pick;

  i18n.add({
    id: {
      'pd.title': 'Detail Produk',
      'pd.notFound': 'Produk tidak ditemukan',
      'pd.notFoundDesc': 'Rangkaian bunga yang kamu cari mungkin sudah dihapus atau tidak tersedia.',
      'pd.size': 'Pilih Ukuran Rangkaian',
      'pd.flowers': 'Komposisi Bunga',
      'pd.meaning': 'Makna Bunga',
      'pd.care': 'Tips Perawatan',
      'pd.dimensions': 'Dimensi',
      'pd.sku': 'SKU',
      'pd.stock': 'Stok tersedia: {n}',
      'pd.reviewsEyebrow': 'Ulasan Pelanggan',
      'pd.reviewsTitle': 'Penilaian & Cerita',
      'pd.writeReview': 'Tulis Ulasan',
      'pd.noReviews': 'Belum ada ulasan. Jadilah yang pertama berbagi cerita!',
      'pd.helpful': 'Membantu ({n})',
      'pd.verified': 'Pembeli Terverifikasi',
      'pd.related': 'Mungkin Kamu Juga Suka',
      'pd.revTitle': 'Judul Ulasan',
      'pd.revText': 'Ceritakan pengalamanmu…',
      'pd.revSaved': 'Terima kasih! Ulasanmu telah ditambahkan.',
      'pd.noteLabel': 'Catatan khusus rangkaian / pita (opsional)',
    },
    en: {
      'pd.title': 'Product Detail',
      'pd.notFound': 'Product not found',
      'pd.notFoundDesc': 'The arrangement you are looking for may have been removed or is unavailable.',
      'pd.size': 'Choose Arrangement Size',
      'pd.flowers': 'Flower Composition',
      'pd.meaning': 'Flower Meaning',
      'pd.care': 'Care Tips',
      'pd.dimensions': 'Dimensions',
      'pd.sku': 'SKU',
      'pd.stock': 'In stock: {n}',
      'pd.reviewsEyebrow': 'Customer Reviews',
      'pd.reviewsTitle': 'Ratings & Stories',
      'pd.writeReview': 'Write a Review',
      'pd.noReviews': 'No reviews yet. Be the first to share your story!',
      'pd.helpful': 'Helpful ({n})',
      'pd.verified': 'Verified Buyer',
      'pd.related': 'You May Also Like',
      'pd.revTitle': 'Review Title',
      'pd.revText': 'Share your experience…',
      'pd.revSaved': 'Thank you! Your review has been added.',
      'pd.noteLabel': 'Bouquet / ribbon note (optional)',
    },
  });

  let product = null;
  let selectedSize = 'm';
  let qty = 1;
  let firstProductRender = true;

  function renderProduct() {
    const root = document.getElementById('pdRoot');
    const bc = document.getElementById('pdBreadcrumb');
    if (!product) {
      bc.innerHTML = `<a href="index.html">${t('nav.home')}</a><span class="material-symbols-rounded">chevron_right</span><a href="catalog.html">${t('nav.shop')}</a>`;
      root.innerHTML = ui.empty({ icon: 'local_florist', title: t('pd.notFound'), text: t('pd.notFoundDesc'), cta: { href: 'catalog.html', label: t('nav.shop'), icon: 'arrow_back' } });
      return;
    }

    document.title = `${pick(product.name)} — Bloom`;
    bc.innerHTML = `<a href="index.html">${t('nav.home')}</a><span class="material-symbols-rounded">chevron_right</span><a href="catalog.html">${t('nav.shop')}</a><span class="material-symbols-rounded">chevron_right</span><span>${ui.esc(pick(product.name))}</span>`;

    const st = db.reviews.stats(product.id);
    const fav = db.wishlist.has(product.id);
    const unitPrice = db.products.priceFor(product, selectedSize);
    const out = product.stock <= 0;

    const mediaCls = firstProductRender ? 'pd-media reveal scale' : 'pd-media';
    firstProductRender = false;

    const galleryImgs = [product.image, ...(Array.isArray(product.images) ? product.images : [])].filter(Boolean);
    const thumbStrip = galleryImgs.length > 1
      ? `<div class="row" id="pdGalleryThumbs" style="gap:8px;margin-top:10px;overflow-x:auto">${galleryImgs.map((src, idx) => `<button type="button" class="icon-btn" data-gallery-src="${ui.esc(src)}" style="width:62px;height:62px;border-radius:14px;overflow:hidden;padding:0;box-shadow:inset 0 0 0 ${idx === 0 ? '2px var(--md-sys-color-primary)' : '1px var(--md-sys-color-outline-variant)'}"><img src="${ui.esc(src)}" alt="" style="width:100%;height:100%;object-fit:cover"></button>`).join('')}</div>`
      : '';

    root.innerHTML = `
      <div class="pd-grid" data-fly-source>
        <div class="${mediaCls}">
          <div id="pdMainMedia">${ui.productImage(product, { eager: true, vt: true })}</div>
          ${thumbStrip}
        </div>
        <div class="stack" style="gap:18px">
          <div class="row row-wrap" style="gap:8px">
            <span class="pill primary">${ui.esc(t('feeling.' + product.feeling))}</span>
            <span class="pill secondary">${ui.esc(t('type.' + product.type))}</span>
            ${out ? `<span class="pill error">${t('badge.soldout')}</span>` : `<span class="pill">${t('pd.stock', { n: product.stock })}</span>`}
          </div>
          <h1 class="display-small">${ui.esc(pick(product.name))}</h1>
          <div class="row" style="gap:10px">
            ${st.count ? `${ui.stars(st.avg, { lg: true })}<strong>${st.avg.toFixed(1)}</strong><span class="muted">(${t('product.reviews', { n: st.count })})</span><span>·</span>` : ''}
            <span class="muted">${t('product.sold', { n: product.sold || 0 })}</span>
          </div>
          <div class="row row-wrap" style="gap:10px;align-items:baseline">
            <div class="headline-medium" id="pdPrice" style="color:var(--md-sys-color-primary)">${fmt.price(unitPrice)}</div>
            ${product.compareAt > product.price ? `<span class="price-old" style="font-size:1rem">${fmt.price(product.compareAt)}</span>` : ''}
          </div>
          <p class="body-large muted">${ui.esc(pick(product.desc))}</p>

          <div class="card card-filled soft stack" style="padding:16px;gap:10px">
            <div><div class="label-large" style="margin-bottom:2px">${t('pd.meaning')}</div><div class="body-medium muted">"${ui.esc(pick(product.meaning))}"</div></div>
            <div><div class="label-large" style="margin-bottom:2px">${t('pd.flowers')}</div><div class="body-medium muted">${ui.esc(pick(product.flowers))}</div></div>
            ${product.careTips ? `<div><div class="label-large" style="margin-bottom:2px">${t('pd.care')}</div><div class="body-medium muted">${ui.esc(pick(product.careTips))}</div></div>` : ''}
            ${(product.dimensions || product.sku) ? `<div class="row row-wrap body-small muted" style="gap:14px;padding-top:4px;border-top:1px solid var(--md-sys-color-outline-variant)">${product.dimensions ? `<span><strong>${t('pd.dimensions')}:</strong> ${ui.esc(product.dimensions)}</span>` : ''}${product.sku ? `<span><strong>${t('pd.sku')}:</strong> ${ui.esc(product.sku)}</span>` : ''}</div>` : ''}
          </div>

          <div>
            <div class="label-large" style="margin-bottom:8px">${t('pd.size')}</div>
            <div class="size-grid" id="sizeGrid">
              ${db.SIZES.map((s) => `
                <button type="button" class="size-opt ${selectedSize === s.id ? 'selected' : ''}" data-size="${s.id}" data-ripple>
                  <div class="title-small">${t('size.' + s.id)}</div>
                  <div class="body-small muted">${ui.esc(pick(s.stems))}</div>
                  <div class="label-medium" style="margin-top:4px">${fmt.price(db.products.priceFor(product, s.id))}</div>
                </button>`).join('')}
            </div>
          </div>

          <div class="field" style="--field-bg:var(--md-sys-color-surface)">
            <div class="field-box"><input id="pdItemNote" type="text" maxlength="300" placeholder=" "><label for="pdItemNote">${t('pd.noteLabel')}</label></div>
          </div>

          <div class="row row-wrap" style="gap:12px;margin-top:6px">
            <div class="stepper">
              <button type="button" id="qtyMinus" ${qty <= 1 || out ? 'disabled' : ''} aria-label="Minus"><span class="material-symbols-rounded">remove</span></button>
              <output id="qtyOut">${qty}</output>
              <button type="button" id="qtyPlus" ${qty >= product.stock || out ? 'disabled' : ''} aria-label="Plus"><span class="material-symbols-rounded">add</span></button>
            </div>
            <button type="button" class="btn btn-filled btn-lg grow" id="addCartBtn" ${out ? 'disabled' : ''} data-ripple>
              <span class="material-symbols-rounded">add_shopping_cart</span>
              <span>${t('action.addToCart')}</span>
            </button>
            <button type="button" class="icon-btn lg outlined fav-btn ${fav ? 'on' : ''}" data-wish="${product.id}" aria-pressed="${fav}" aria-label="${t('nav.wishlist')}">
              <span class="material-symbols-rounded">favorite</span>
            </button>
          </div>
        </div>
      </div>`;

    function syncSelection() {
      const out = product.stock <= 0;
      const priceEl = document.getElementById('pdPrice');
      const qtyOut = document.getElementById('qtyOut');
      const minusBtn = document.getElementById('qtyMinus');
      const plusBtn = document.getElementById('qtyPlus');
      if (priceEl) priceEl.textContent = fmt.price(db.products.priceFor(product, selectedSize));
      if (qtyOut) qtyOut.textContent = qty;
      if (minusBtn) minusBtn.disabled = qty <= 1 || out;
      if (plusBtn) plusBtn.disabled = qty >= product.stock || out;
      document.querySelectorAll('#sizeGrid .size-opt').forEach((b) => {
        b.classList.toggle('selected', b.dataset.size === selectedSize);
      });
    }

    document.getElementById('sizeGrid').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-size]');
      if (!btn || btn.dataset.size === selectedSize) return;
      selectedSize = btn.dataset.size;
      syncSelection();
    });

    document.getElementById('qtyMinus').addEventListener('click', () => {
      if (qty > 1) { qty--; syncSelection(); }
    });
    document.getElementById('qtyPlus').addEventListener('click', () => {
      if (qty < product.stock) { qty++; syncSelection(); }
    });
    document.getElementById('pdGalleryThumbs')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-gallery-src]');
      if (!btn) return;
      const imgEl = document.querySelector('#pdMainMedia img');
      if (imgEl) imgEl.src = btn.dataset.gallerySrc;
      document.querySelectorAll('#pdGalleryThumbs [data-gallery-src]').forEach((b) => {
        b.style.boxShadow = `inset 0 0 0 ${b === btn ? '2px var(--md-sys-color-primary)' : '1px var(--md-sys-color-outline-variant)'}`;
      });
    });

    async function addSelectedToCart(btnEl) {
      const noteEl = document.getElementById('pdItemNote');
      const note = noteEl?.value?.trim() || '';
      const r = await db.cart.add(product.id, { size: selectedSize, qty, note });
      if (!r.ok) {
        if (r.error === 'auth') return ui.promptAuth({ reason: 'cart', onSuccess: () => addSelectedToCart(btnEl) });
        return ui.snackbar(t('cart.outOfStock'), { icon: 'error' });
      }
      if (noteEl) noteEl.value = '';
      ui.flyToCart(btnEl).then(() => ui.updateBadges('cart'));
      ui.snackbar(t('cart.added', { name: pick(product.name) }), { icon: 'shopping_bag', action: t('cart.view'), onAction: () => ui.navigate('cart.html') });
    }

    document.getElementById('addCartBtn').addEventListener('click', (e) => {
      const btn = e.currentTarget;
      if (!db.auth.current()) return ui.promptAuth({ reason: 'cart', onSuccess: () => addSelectedToCart(btn) });
      addSelectedToCart(btn);
    });
  }

  function renderReviews() {
    if (!product) return;
    document.getElementById('pdReviewsSection').hidden = false;
    const st = db.reviews.stats(product.id);
    const list = db.reviews.forProduct(product.id);

    document.getElementById('revSummary').innerHTML = `
      <div class="display-medium" style="color:var(--md-sys-color-primary)">${st.avg.toFixed(1)}</div>
      <div style="margin:6px 0">${ui.stars(st.avg, { lg: true })}</div>
      <div class="body-small muted" style="margin-bottom:16px">${t('product.reviews', { n: st.count })}</div>
      <div class="stack" style="gap:6px">
        ${[5, 4, 3, 2, 1].map((star) => {
          const c = st.dist[star - 1] || 0;
          const pct = st.count ? Math.round((c / st.count) * 100) : 0;
          return `<div class="rev-bar"><span>${star}★</span><div class="progress"><span style="--value:${pct}%"></span></div><span class="muted">${c}</span></div>`;
        }).join('')}
      </div>`;

    const revList = document.getElementById('revList');
    if (!list.length) {
      revList.innerHTML = `<div class="card card-outlined"><p class="muted">${t('pd.noReviews')}</p></div>`;
    } else {
      revList.innerHTML = list.map((r) => `
        <article class="card card-elevated" style="padding:18px">
          <div class="row row-between" style="margin-bottom:8px">
            <div class="row">
              <span class="avatar">${ui.esc(r.userName.charAt(0))}</span>
              <div>
                <div class="title-small">${ui.esc(r.userName)}</div>
                <div class="body-small muted">${fmt.date(r.createdAt)}${r.verified ? ` · <span style="color:var(--md-sys-color-primary)">${t('pd.verified')}</span>` : ''}</div>
              </div>
            </div>
            ${ui.stars(r.rating)}
          </div>
          <div class="title-small" style="margin-bottom:4px">${ui.esc(pick(r.title))}</div>
          <p class="body-medium muted">${ui.esc(pick(r.text))}</p>
          <div style="margin-top:10px">
            <button type="button" class="btn btn-text btn-sm" data-helpful="${r.id}">
              <span class="material-symbols-rounded">thumb_up</span>
              <span>${t('pd.helpful', { n: r.helpful || 0 })}</span>
            </button>
          </div>
        </article>`).join('');
    }
  }

  function renderRelated() {
    if (!product) return;
    const rel = db.products.all().filter((p) => p.id !== product.id && p.feeling === product.feeling).slice(0, 4);
    if (!rel.length) return;
    document.getElementById('pdRelatedSection').hidden = false;
    document.getElementById('pdRelated').innerHTML = rel.map((p, i) => ui.productCard(p, { i })).join('');
  }

  function openReviewDialog() {
    if (!db.auth.current()) {
      return ui.promptAuth({ reason: 'default', onSuccess: () => openReviewDialog() });
    }
    let rating = 5;
    ui.dialog({
      title: t('pd.writeReview'),
      icon: 'rate_review',
      body: `
        <div class="stack" style="gap:14px">
          <div class="row" id="dlgStars" style="justify-content:center;gap:6px">
            ${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="icon-btn" data-star="${n}"><span class="material-symbols-rounded fill" style="color:#e8a33d">star</span></button>`).join('')}
          </div>
          <div class="field"><div class="field-box"><input id="revTitleIn" type="text" maxlength="160" placeholder=" " required><label for="revTitleIn">${t('pd.revTitle')}</label></div></div>
          <div class="field"><div class="field-box"><textarea id="revTextIn" maxlength="1000" placeholder=" " required></textarea><label for="revTextIn">${t('pd.revText')}</label></div></div>
        </div>`,
      actions: [
        { label: t('action.cancel'), value: false },
        {
          label: t('action.save'),
          variant: 'filled',
          onClick: async (dlg) => {
            const titleEl = dlg.querySelector('#revTitleIn');
            const textEl = dlg.querySelector('#revTextIn');
            const title = titleEl.value.trim();
            const text = textEl.value.trim();
            titleEl.closest('.field').classList.toggle('error', !title);
            textEl.closest('.field').classList.toggle('error', !text);
            if (!title || !text) {
              ui.snackbar(t('common.required'), { icon: 'error' });
              return false;
            }
            try {
              await db.reviews.add({ productId: product.id, rating, title: { id: title, en: title }, text: { id: text, en: text } });
              ui.snackbar(t('pd.revSaved'), { icon: 'check_circle' });
              renderReviews();
              renderProduct();
              return true;
            } catch (err) {
              ui.snackbar(err.message || t('common.error'), { icon: 'error' });
              return false;
            }
          },
        },
      ],
      onOpen: (dlg) => {
        dlg.querySelector('#dlgStars').addEventListener('click', (e) => {
          const b = e.target.closest('[data-star]');
          if (!b) return;
          rating = +b.dataset.star;
          dlg.querySelectorAll('#dlgStars .material-symbols-rounded').forEach((ic, idx) => {
            ic.classList.toggle('fill', idx < rating);
            ic.style.color = idx < rating ? '#e8a33d' : 'var(--md-sys-color-outline-variant)';
          });
        });
      },
    });
  }

  async function init() {
    await db.ready;
    const id = ui.param('id');
    const fallback = db.products.all()[0];
    const targetId = id || (fallback && fallback.id);
    if (targetId) {
      try {
        const detail = await db.products.fetchDetail(targetId);
        product = detail.product || db.products.get(targetId);
      } catch (_) {
        product = db.products.get(targetId) || null;
      }
    }
    renderProduct();
    renderReviews();
    renderRelated();

    document.getElementById('writeReviewBtn')?.addEventListener('click', openReviewDialog);
    document.getElementById('revList')?.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-helpful]');
      if (!b) return;
      try {
        await db.reviews.markHelpful(b.dataset.helpful);
        renderReviews();
      } catch (err) {
        ui.snackbar(err.message || t('common.error'), { icon: 'error' });
      }
    });
  }

  document.addEventListener('DOMContentLoaded', init);
  document.addEventListener('bloom:langchange', () => { renderProduct(); renderReviews(); renderRelated(); });
})(window.Bloom);

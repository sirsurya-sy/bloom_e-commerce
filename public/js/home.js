/**
 * BLOOM — Editorial Homepage Logic
 * Mood Switcher Hero, Sticky Flower Notes, Quick Bouquet Matcher, Asymmetric Bento
 */
(function (B) {
  const { db, ui, t, i18n, fmt } = B;
  const pick = i18n.pick;

  i18n.add({
    id: {
      'home.title': 'Beranda',
      'home.eyebrow': 'Butik Bunga · Material You',
      'home.headline': 'Every Flower Has a <span class="italic-accent">Feeling.</span>',
      'home.sub': 'BLOOM bukan sekadar toko bunga. Kami percaya setiap rangkaian memiliki cerita untuk menyampaikan cinta, terima kasih, kebahagiaan, dan perhatian tanpa perlu banyak kata.',
      'home.buildBouquet': 'Rangkai Buketmu',
      'home.pickMood': 'Pilih Suasana:',
      'home.essenceLabel': 'ESENSI BLOOM',
      'home.essenceSub': 'Karena terkadang, perasaan terindah tidak selalu membutuhkan kata-kata.',
      'home.statBouquets': 'Rangkaian Terkirim',
      'home.statRating': 'Rating Pelanggan',
      'home.statExpress': 'Kirim Express',
      'home.momentsEyebrow': 'Bahasa Kelopak',
      'home.momentsTitle': 'Setiap Bunga Menyimpan Cerita',
      'home.momentsDesc': 'Arahkan atau pilih catatan bunga di samping untuk melihat bagaimana setiap rangkaian menyampaikan perasaanmu.',
      'home.matcherEyebrow': 'Rekomendasi Personal',
      'home.matcherTitle': 'Temukan Rangkaian yang Tepat',
      'home.matcherStep1': '1. Perasaan yang Ingin Disampaikan',
      'home.matcherStep2': '2. Gaya Rangkaian',
      'home.matcherStep3': '3. Ukuran',
      'home.featuredEyebrow': 'Pilihan Favorit',
      'home.featuredTitle': 'Rangkaian Terlaris',
      'home.storyEyebrow': 'Cerita Kami',
      'home.storyTitle': 'The Art of Expressing Feelings Through Flowers.',
      'home.storyBody1': 'BLOOM hadir dari keyakinan sederhana: terkadang perasaan terindah tidak selalu membutuhkan kata-kata. Cukup biarkan bunga yang menyampaikannya.',
      'home.storyBody2': 'Setiap buket dirangkai dengan penuh perhatian terhadap detail, memadukan kesegaran bunga pilihan dengan estetika yang hangat dan elegan.',
      'home.faqEyebrow': 'Bantuan',
      'home.faqTitle': 'Pertanyaan Umum',
      'home.ctaEyebrow': 'BLOOM FLORAL BOUTIQUE',
      'home.ctaHeadline': 'Siap menyampaikan perasaan hari ini?',
      'home.viewDetail': 'Lihat Detail',
      'home.anatomyEyebrow': 'Anatomi Rangkaian',
      'home.anatomyTitle': 'Mengapa Rangkaian BLOOM Berbeda?',
      'home.waveEyebrow': 'ULASAN PELANGGAN',
      'home.waveTitle': 'Bunga yang Berbicara — Hati yang Merasakan Kehangatannya!',
    },
    en: {
      'home.title': 'Home',
      'home.eyebrow': 'Floral Boutique · Material You',
      'home.headline': 'Every Flower Has a <span class="italic-accent">Feeling.</span>',
      'home.sub': 'BLOOM is more than just a flower shop. We believe every arrangement tells a story to express love, gratitude, joy, and care without needing many words.',
      'home.buildBouquet': 'Build Your Bouquet',
      'home.pickMood': 'Choose Mood:',
      'home.essenceLabel': 'BLOOM ESSENCE',
      'home.essenceSub': 'Because sometimes, the most beautiful feelings don\'t need words.',
      'home.statBouquets': 'Bouquets Delivered',
      'home.statRating': 'Customer Rating',
      'home.statExpress': 'Express Delivery',
      'home.momentsEyebrow': 'Language of Petals',
      'home.momentsTitle': 'Every Flower Holds a Story',
      'home.momentsDesc': 'Hover or select a flower note to see how each arrangement expresses your feelings.',
      'home.matcherEyebrow': 'Personal Recommendation',
      'home.matcherTitle': 'Find the Right Arrangement',
      'home.matcherStep1': '1. Feeling to Express',
      'home.matcherStep2': '2. Arrangement Style',
      'home.matcherStep3': '3. Size',
      'home.featuredEyebrow': 'Customer Favorites',
      'home.featuredTitle': 'Bestselling Arrangements',
      'home.storyEyebrow': 'Our Story',
      'home.storyTitle': 'The Art of Expressing Feelings Through Flowers.',
      'home.storyBody1': 'BLOOM was born from a simple belief: sometimes the most beautiful feelings don\'t need words. Simply let flowers speak.',
      'home.storyBody2': 'Every bouquet is arranged with care for every detail, pairing fresh hand-picked blooms with warm, timeless elegance.',
      'home.faqEyebrow': 'Help',
      'home.faqTitle': 'Frequently Asked Questions',
      'home.ctaEyebrow': 'BLOOM FLORAL BOUTIQUE',
      'home.ctaHeadline': 'Ready to express a feeling today?',
      'home.viewDetail': 'View Detail',
      'home.anatomyEyebrow': 'Arrangement Anatomy',
      'home.anatomyTitle': 'Why BLOOM Arrangements Stand Out',
      'home.waveEyebrow': 'CUSTOMER REVIEWS',
      'home.waveTitle': 'Flowers That Speak — Hearts That Feel the Warmth!',
    },
  });

  const VALUES = [
    { num: '01', title: 'Thoughtfulness', desc: { id: 'Setiap rangkaian dibuat dengan perhatian terhadap detail.', en: 'Every arrangement is crafted with attention to detail.' } },
    { num: '02', title: 'Creativity', desc: { id: 'Menghadirkan ide dan kreasi bunga yang menarik.', en: 'Bringing fresh, expressive floral creations.' } },
    { num: '03', title: 'Elegance', desc: { id: 'Mengutamakan keindahan dan kesederhanaan.', en: 'Prioritizing beauty and timeless simplicity.' } },
    { num: '04', title: 'Emotion', desc: { id: 'Menghadirkan makna dan perasaan dalam setiap rangkaian.', en: 'Infusing meaning and feeling into every bouquet.' } },
  ];

  const FAQS = [
    {
      q: { id: 'Berapa lama pengiriman bunga?', en: 'How fast is flower delivery?' },
      a: { id: 'Kami menyediakan pengiriman Reguler sesuai tanggal & slot pilihan, serta Express 3 Jam untuk area Jakarta dan sekitarnya.', en: 'We offer Regular delivery on your chosen date & time slot, plus 3-Hour Express within Greater Jakarta.' },
    },
    {
      q: { id: 'Apakah bisa menyertakan kartu ucapan?', en: 'Can I include a greeting card?' },
      a: { id: 'Tentu! Di halaman Checkout Anda dapat menulis pesan pribadi untuk kartu ucapan secara gratis.', en: 'Yes! On the Checkout page you can write a personal message for a complimentary greeting card.' },
    },
    {
      q: { id: 'Metode pembayaran apa saja yang tersedia?', en: 'What payment methods are supported?' },
      a: { id: 'Mendukung Transfer Bank / Virtual Account, E-Wallet (GoPay, OVO, DANA, ShopeePay), QRIS, Kartu Kredit/Debit, dan COD.', en: 'We support Bank Transfer / Virtual Account, E-Wallets (GoPay, OVO, DANA, ShopeePay), QRIS, Credit/Debit Cards, and COD.' },
    },
  ];

  let matcher = { feeling: 'love', type: 'bouquet', size: 'm' };

  function renderMatcher() {
    document.getElementById('matcherFeelings').innerHTML = db.FEELINGS.map((f) => `
      <button type="button" class="chip ${matcher.feeling === f ? 'selected' : ''}" data-mf="${f}" data-ripple>
        <span class="material-symbols-rounded chip-check">check</span><span>${ui.esc(t('feeling.' + f))}</span>
      </button>`).join('');

    document.getElementById('matcherTypes').innerHTML = db.TYPES.map((tp) => `
      <button type="button" class="chip ${matcher.type === tp ? 'selected' : ''}" data-mt="${tp}" data-ripple>
        <span class="material-symbols-rounded chip-check">check</span><span>${ui.esc(t('type.' + tp))}</span>
      </button>`).join('');

    document.getElementById('matcherSizes').innerHTML = db.SIZES.map((s) => `
      <button type="button" class="${matcher.size === s.id ? 'selected' : ''}" data-ms="${s.id}" data-ripple>
        <span class="material-symbols-rounded">check</span>${ui.esc(t('size.' + s.id))}
      </button>`).join('');

    const all = db.products.all().filter((p) => p.stock > 0);
    const exact = all.find((p) => p.feeling === matcher.feeling && p.type === matcher.type);
    const byFeeling = all.find((p) => p.feeling === matcher.feeling);
    const best = exact || byFeeling || all[0];
    const res = document.getElementById('matcherResult');
    if (res && best) {
      const price = db.products.priceFor(best, matcher.size);
      res.innerHTML = `
        <div class="matcher-result-card" data-fly-source>
          <a href="product.html?id=${best.id}" aria-label="${ui.esc(pick(best.name))}">${ui.productImage(best)}</a>
          <div class="stack" style="gap:10px">
            <div class="label-medium muted" style="letter-spacing:0.06em;text-transform:uppercase">${ui.esc(t('feeling.' + best.feeling))} · ${ui.esc(t('size.' + matcher.size))}</div>
            <a href="product.html?id=${best.id}" class="headline-small" style="text-decoration:none">${ui.esc(pick(best.name))}</a>
            <p class="body-small muted">${ui.esc(pick(best.flowers))}</p>
            <div class="title-large" style="color:var(--md-sys-color-primary)">${fmt.price(price)}</div>
            <div class="row row-wrap" style="gap:8px">
              <button type="button" class="btn btn-filled" data-add-cart="${best.id}" data-size="${matcher.size}" data-ripple>
                <span class="material-symbols-rounded">add_shopping_cart</span><span>${t('action.addToCart')}</span>
              </button>
              <a href="product.html?id=${best.id}" class="btn btn-outlined btn-sm">${t('home.viewDetail')}</a>
            </div>
          </div>
        </div>`;
    }
  }

  let featuredSlideCount = 0;

  const FEATURED_SLIDES = [
    { src: 'assets/featured/slide-1.webp', id: 'p03', alt: { id: 'Bunga Matahari Mekar Utama', en: 'Blooming Golden Sunflower' } },
    { src: 'assets/featured/slide-2.webp', id: 'p03', alt: { id: 'Kebun Bunga Matahari Cerah', en: 'Sunlit Sunflower Garden' } },
    { src: 'assets/featured/slide-3.webp', id: 'p03', alt: { id: 'Bunga Matahari Segar di Tangkai', en: 'Fresh Stemmed Sunflowers' } },
    { src: 'assets/featured/slide-4.webp', id: 'p03', alt: { id: 'Sudut Dekat Bunga Matahari', en: 'Sunflower Side Profile' } },
    { src: 'assets/featured/slide-5.webp', id: 'p03', alt: { id: 'Mahkota Kelopak Matahari Emas', en: 'Golden Petals Close-Up' } },
    { src: 'assets/featured/slide-6.webp', id: 'p03', alt: { id: 'Bunga Matahari di Pagi Hari', en: 'Morning Sunflowers' } },
  ];

  function renderFeaturedSlider() {
    const track = document.getElementById('featuredTrack');
    if (!track) return;
    featuredSlideCount = FEATURED_SLIDES.length;
    const cardHtml = (slide, i) => `
      <article class="drag-slide">
        <div class="drag-slide-media">
          <a href="product.html?id=${slide.id}" draggable="false" aria-label="${ui.esc(pick(slide.alt))}">
            <div class="pimg loaded">
              <img src="${slide.src}" alt="${ui.esc(pick(slide.alt))}" draggable="false" loading="${i >= 5 && i <= 12 ? 'eager' : 'lazy'}" decoding="async" />
            </div>
          </a>
        </div>
      </article>`;
    const repeated = [...FEATURED_SLIDES, ...FEATURED_SLIDES, ...FEATURED_SLIDES];
    track.innerHTML = repeated.map((s, i) => cardHtml(s, i)).join('');
    dragSliderCtrl?.refresh(!featuredInitialized);
    featuredInitialized = true;
  }

  let featuredInitialized = false;
  let dragSliderCtrl = null;
  function initDragSlider() {
    const viewport = document.getElementById('featuredViewport');
    const track = document.getElementById('featuredTrack');
    const pill = document.getElementById('dragCursorPill');
    if (!viewport || !track) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let currentX = 0;
    let targetX = 0;
    let vx = 0;
    let isDown = false;
    let startX = 0;
    let startTrackX = 0;
    let lastClientX = 0;
    let lastTime = 0;
    let movedDist = 0;
    let slideW = 380;
    let slideStep = 400;
    let setWidth = 0;
    let baseOffset = 0;
    let viewportW = 1000;
    let initialized = false;
    let slideImgNodes = [];
    let rafId = 0;

    let px = -200, py = -200, cx = -200, cy = -200, pillVisible = false, lastRafTime = 0, wheelSnapTimer = 0;

    function wake() {
      if (!rafId) rafId = requestAnimationFrame(loop);
    }

    function measure(resetPos = false) {
      const first = track.querySelector('.drag-slide');
      const gap = parseFloat(getComputedStyle(track).gap) || 24;
      viewportW = viewport.clientWidth || 1000;
      slideW = first ? first.getBoundingClientRect().width : 380;
      slideStep = slideW + gap;
      setWidth = featuredSlideCount * slideStep;
      baseOffset = Math.max(20, (viewportW - slideW) * 0.5);
      slideImgNodes = [...track.querySelectorAll('.drag-slide')].map((s) => [...s.querySelectorAll('.pimg img, .pimg .ph-art')]);
      if (!initialized || resetPos) {
        currentX = baseOffset - setWidth;
        targetX = currentX;
        track.style.transform = `translate3d(${currentX.toFixed(2)}px, 0, 0)`;
        initialized = true;
      }
    }

    function wrap() {
      if (!setWidth) return;
      while (currentX > -setWidth * 0.5 + baseOffset) {
        currentX -= setWidth;
        targetX -= setWidth;
        startTrackX -= setWidth;
      }
      while (currentX < -setWidth * 1.5 + baseOffset) {
        currentX += setWidth;
        targetX += setWidth;
        startTrackX += setWidth;
      }
    }

    function applyParallax() {
      if (reduced) return;
      const halfVW = viewportW * 0.5;
      const maxShift = Math.min(185, slideW * 0.215);
      for (let i = 0; i < slideImgNodes.length; i++) {
        const targets = slideImgNodes[i];
        if (!targets || !targets.length) continue;
        const slideLeft = currentX + i * slideStep;
        if (slideLeft + slideW < -200 || slideLeft > viewportW + 200) continue;
        const centerOffset = (slideLeft + slideW * 0.5 - halfVW) / viewportW;
        const shift = Math.max(-maxShift, Math.min(maxShift, centerOffset * -285));
        const tf = `translate3d(${shift.toFixed(1)}px, 0, 0) scale(1.46)`;
        for (let j = 0; j < targets.length; j++) targets[j].style.transform = tf;
      }
    }

    function snapToNearest(projected) {
      return Math.round((projected - baseOffset) / slideStep) * slideStep + baseOffset;
    }

    viewport.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button, .btn, .icon-btn')) return;
      clearTimeout(wheelSnapTimer);
      measure();
      isDown = true;
      movedDist = 0;
      startX = e.clientX;
      lastClientX = e.clientX;
      lastTime = performance.now();
      startTrackX = currentX;
      vx = 0;
      viewport.classList.add('is-dragging');
      viewport.setPointerCapture(e.pointerId);
      wake();
    });

    viewport.addEventListener('pointermove', (e) => {
      px = e.clientX;
      py = e.clientY;
      const overAction = !!e.target.closest('button, .btn, .icon-btn');
      if (pill) {
        if (!pillVisible) { cx = px; cy = py; pillVisible = true; }
        pill.classList.toggle('visible', !overAction);
        if (!overAction) wake();
      }

      if (!isDown) return;
      const dx = e.clientX - startX;
      movedDist = Math.max(movedDist, Math.abs(dx));

      const now = performance.now();
      const dt = Math.max(8, now - lastTime);
      const instVx = (e.clientX - lastClientX) / dt;
      vx = vx * 0.55 + instVx * 0.45;
      lastClientX = e.clientX;
      lastTime = now;

      currentX = startTrackX + dx * 0.92;
      targetX = currentX;
      wrap();
      track.style.transform = `translate3d(${currentX.toFixed(2)}px, 0, 0)`;
      applyParallax();
    }, { passive: true });

    function release(e) {
      if (!isDown) return;
      isDown = false;
      viewport.classList.remove('is-dragging');
      try { viewport.releasePointerCapture(e.pointerId); } catch (_) {}
      if (performance.now() - lastTime > 110) vx = 0;
      const maxThrow = slideStep * 3.2;
      const rawThrow = vx * 520;
      const throwDist = Math.abs(rawThrow) < 18 ? 0 : Math.max(-maxThrow, Math.min(maxThrow, rawThrow));
      targetX = snapToNearest(currentX + throwDist);
      wake();
    }

    viewport.addEventListener('pointerup', release);
    viewport.addEventListener('pointercancel', release);
    viewport.addEventListener('mouseleave', () => {
      pillVisible = false;
      pill?.classList.remove('visible');
    });

    viewport.addEventListener('wheel', (e) => {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 1.5) {
        e.preventDefault();
        measure();
        const step = Math.max(-220, Math.min(220, e.deltaX * 0.95));
        targetX -= step;
        clearTimeout(wheelSnapTimer);
        wheelSnapTimer = setTimeout(() => {
          targetX = snapToNearest(targetX);
          wake();
        }, 260);
        wake();
      }
    }, { passive: false });

    viewport.addEventListener('dragstart', (e) => e.preventDefault());

    viewport.addEventListener('click', (e) => {
      if (movedDist > 6 && e.target.closest('a')) e.preventDefault();
    }, true);

    document.getElementById('dragPrevBtn')?.addEventListener('click', () => {
      measure();
      targetX = snapToNearest(targetX + slideStep);
      wake();
    });
    document.getElementById('dragNextBtn')?.addEventListener('click', () => {
      measure();
      targetX = snapToNearest(targetX - slideStep);
      wake();
    });

    window.addEventListener('resize', () => { measure(false); applyParallax(); });
    measure(true);
    applyParallax();

    function loop(now = performance.now()) {
      rafId = 0;
      const dt = Math.min(50, Math.max(4, now - (lastRafTime || now - 16.7)));
      lastRafTime = now;
      const kSlide = 1 - Math.pow(1 - 0.058, dt / 16.67);
      const kPill = 1 - Math.pow(1 - 0.24, dt / 16.67);
      let needsNext = false;

      if (!isDown && currentX !== targetX) {
        if (Math.abs(targetX - currentX) <= 0.15 || reduced) currentX = targetX;
        else { currentX += (targetX - currentX) * kSlide; needsNext = true; }
        wrap();
        track.style.transform = `translate3d(${currentX.toFixed(2)}px, 0, 0)`;
        applyParallax();
      }
      if (pill && pillVisible) {
        const dx = px - cx, dy = py - cy;
        cx += dx * kPill;
        cy += dy * kPill;
        const scale = isDown ? 0.92 : 1;
        pill.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0) scale(${scale})`;
        if (Math.abs(dx) + Math.abs(dy) > 0.3 || isDown) needsNext = true;
      }
      if (needsNext) wake();
      else lastRafTime = 0;
    }

    dragSliderCtrl = { refresh: (reset) => { measure(reset); applyParallax(); } };
  }

  function renderStaticSections() {
    const valuesGrid = document.getElementById('values');
    if (valuesGrid) {
      valuesGrid.innerHTML = VALUES.map((v, i) => `
        <div class="manifesto-row reveal" style="--i:${i}">
          <span class="manifesto-num">${v.num}</span>
          <div>
            <div class="title-medium" style="margin-bottom:4px">${ui.esc(v.title)}</div>
            <div class="body-medium muted">${ui.esc(pick(v.desc))}</div>
          </div>
        </div>`).join('');
    }
    const faqList = document.getElementById('faqList');
    if (faqList) {
      faqList.innerHTML = FAQS.map((f) => `
        <details class="faq-item">
          <summary><span>${ui.esc(pick(f.q))}</span><span class="material-symbols-rounded">expand_more</span></summary>
          <div class="faq-body">${ui.esc(pick(f.a))}</div>
        </details>`).join('');
    }
  }

  const ANATOMY_CALLOUTS = [
    { pos: 'tl', title: { id: 'Bunga Segar Pilihan', en: 'Hand-Picked Fresh Blooms' }, desc: { id: 'Dipetik dan dirangkai setiap pagi agar kesegaran tahan lebih lama.', en: 'Selected and arranged every morning for lasting freshness.' } },
    { pos: 'tr', title: { id: 'Makna di Setiap Kelopak', en: 'Meaning in Every Petal' }, desc: { id: 'Dikurasi khusus untuk menyampaikan cinta, syukur, dan bahagia.', en: 'Thoughtfully curated to express love, gratitude, and joy.' } },
    { pos: 'bl', title: { id: 'Kartu Ucapan Personal', en: 'Personal Greeting Card' }, desc: { id: 'Tulis pesan tulusmu secara gratis pada setiap pemesanan.', en: 'Write your heartfelt message for free with every order.' } },
    { pos: 'br', title: { id: 'Pengiriman Hati-Hati', en: 'Handled With Care' }, desc: { id: 'Kemasan aman menjaga kelopak tetap utuh hingga tiba di tujuan.', en: 'Protective packaging keeps petals fresh until arrival.' } },
  ];

  function renderAnatomy() {
    const stage = document.getElementById('anatomyStage');
    if (!stage) return;
    const baseProd = db.products.get('p03') || db.products.all()[0];
    const centerProd = Object.assign({}, baseProd, { image: 'assets/featured/slide-5.webp' });
    stage.innerHTML = `
      <a href="product.html?id=${centerProd.id}" class="anatomy-center reveal scale" aria-label="${ui.esc(pick(centerProd.name))}">${ui.productImage(centerProd, { cls: 'square', eager: true })}</a>
      ${ANATOMY_CALLOUTS.map((c, i) => `
        <div class="anatomy-callout ${c.pos} reveal" style="--i:${i}">
          <span class="anatomy-check"><span class="material-symbols-rounded">check</span></span>
          <div>
            <div class="title-small" style="margin-bottom:4px">${ui.esc(pick(c.title))}</div>
            <div class="body-small muted">${ui.esc(pick(c.desc))}</div>
          </div>
        </div>`).join('')}`;
  }

  function renderWaveReviews() {
    const grid = document.getElementById('waveReviewsGrid');
    if (!grid) return;
    const revs = db.reviews.all().filter((r) => r.rating >= 5).slice(0, 3);
    grid.innerHTML = revs.map((r, i) => {
      const p = db.products.get(r.productId);
      return `<article class="wave-review-card reveal" style="--i:${i}">
        <div class="row row-between">
          <div class="row">
            <span class="avatar">${ui.esc(r.userName.charAt(0))}</span>
            <div>
              <div class="title-small">${ui.esc(r.userName)}</div>
              <div class="body-small muted">${p ? ui.esc(pick(p.name)) : ''}</div>
            </div>
          </div>
          ${ui.stars(r.rating)}
        </div>
        <div class="title-medium">"${ui.esc(pick(r.title))}"</div>
        <p class="body-medium muted">${ui.esc(pick(r.text))}</p>
      </article>`;
    }).join('');
  }

  function renderAll() {
    renderAnatomy();
    renderMatcher();
    renderFeaturedSlider();
    renderStaticSections();
    renderWaveReviews();
  }

  async function init() {
    await db.ready;
    renderAll();
    initDragSlider();
    document.dispatchEvent(new CustomEvent('bloom:home-rendered'));
    requestAnimationFrame(() => {
      B.motion?.alignHash?.({ immediate: true });
    });

    document.getElementById('matcher')?.addEventListener('click', (e) => {
      const f = e.target.closest('[data-mf]');
      const tp = e.target.closest('[data-mt]');
      const s = e.target.closest('[data-ms]');
      if (f) { matcher.feeling = f.dataset.mf; renderMatcher(); }
      if (tp) { matcher.type = tp.dataset.mt; renderMatcher(); }
      if (s) { matcher.size = s.dataset.ms; renderMatcher(); }
    });
  }

  document.addEventListener('DOMContentLoaded', init);
  document.addEventListener('bloom:langchange', renderAll);
})(window.Bloom);

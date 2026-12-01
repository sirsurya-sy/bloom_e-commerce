/**
 * BLOOM — Optimized Lenis Smooth Scroll & Motion Engine
 * Menggunakan wake-on-demand RAF, viewport-gated marquee/scroll effects,
 * dan batched DOM reads/writes untuk performa 60/120fps yang ringan.
 */
window.Bloom = window.Bloom || {};
(function (B) {
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  let lenis = null;
  let velocity = 0;

  // Cached DOM nodes & visibility flags
  let progressBar = null;
  let heroBlobs = [];
  let anatomySec = null, anatomyPath = null, anatomySvg = null, anatomyPathLen = 0, anatomyVisible = true;
  let anatCurDraw = 0, anatTargetDraw = 0, anatCurDrift = 0, anatTargetDrift = 0;
  let revSec = null, revSvg = null, revText = null, revSparks = null, revSparkData = [], revVisible = true;
  let revCurP = 0, revTargetP = 0;
  let scribbles = [];
  let dampRafId = 0, dampLastTime = 0;

  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const easeInOut = (p) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);

  function loadLenis() {
    return new Promise((resolve) => {
      if (window.Lenis) return resolve(window.Lenis);
      const s = document.createElement('script');
      s.src = 'https://unpkg.com/lenis@1.1.18/dist/lenis.min.js';
      s.async = true;
      s.onload = () => resolve(window.Lenis || null);
      s.onerror = () => resolve(null);
      document.head.appendChild(s);
    });
  }

  function initScrollProgress() {
    if (document.getElementById('scrollProgress')) return;
    progressBar = document.createElement('div');
    progressBar.id = 'scrollProgress';
    progressBar.className = 'scroll-progress';
    progressBar.setAttribute('aria-hidden', 'true');
    document.body.appendChild(progressBar);
  }

  function initScrollDrivenPaths() {
    heroBlobs = [...document.querySelectorAll('.hero-blob')];

    anatomySec = document.getElementById('anatomy');
    anatomyPath = document.getElementById('anatomyWavePath');
    anatomySvg = document.getElementById('anatomyWaveSvg');
    if (anatomyPath && !reduced()) {
      anatomyPathLen = anatomyPath.getTotalLength();
      anatomyPath.style.strokeDasharray = `${anatomyPathLen}`;
      anatomyPath.style.strokeDashoffset = `${anatomyPathLen}`;
    }

    revSec = document.getElementById('reviews-wave');
    revSvg = document.getElementById('reviewsWaveSvg');
    revText = document.getElementById('waveTextPath');
    revSparks = document.getElementById('waveSparksSvg');
    if (revSparks && !reduced()) {
      const dirs = [
        { dx: 10, dy: -12 },
        { dx: 14, dy: -6 },
        { dx: 12, dy: 2 },
      ];
      revSparkData = [...revSparks.querySelectorAll('.wave-spark-line')].map((line, i) => {
        const len = line.getTotalLength ? line.getTotalLength() : 38;
        line.style.strokeDasharray = `${len.toFixed(1)}`;
        line.style.strokeDashoffset = `${len.toFixed(1)}`;
        return { el: line, len, delay: i * 0.065, dir: dirs[i] || { dx: 10, dy: -8 } };
      });
    }

    const visIo = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.target === anatomySec) anatomyVisible = en.isIntersecting;
        if (en.target === revSec) revVisible = en.isIntersecting;
        for (let i = 0; i < scribbles.length; i++) {
          if (scribbles[i].el === en.target) scribbles[i].visible = en.isIntersecting;
        }
      });
    }, { rootMargin: '140px 0px' }) : null;

    scribbles = [...document.querySelectorAll('[data-scroll-scribble]')].map((el) => {
      const strokes = [...el.querySelectorAll('.scribble-stroke')].map((node) => {
        const len = node.getTotalLength ? node.getTotalLength() : 220;
        const seg = (node.dataset.seg || '0,1').split(',').map(Number);
        const startAt = seg[0] || 0;
        const endAt = seg[1] > startAt ? seg[1] : 1;
        if (!reduced()) {
          node.style.strokeDasharray = `${len.toFixed(1)}`;
          node.style.strokeDashoffset = `${len.toFixed(1)}`;
        }
        return { node, len, startAt, span: endAt - startAt };
      });
      const dots = [...el.querySelectorAll('.scribble-dot')].map((node) => {
        if (!reduced()) {
          node.style.opacity = '0';
          node.style.transform = 'scale(0)';
        }
        return node;
      });
      if (visIo) visIo.observe(el);
      return {
        el, mode: el.dataset.scribbleMode || 'arrow', strokes, dots,
        visible: true, rect: null, curDraw: 0, targetDraw: 0, curDrift: 0, targetDrift: 0,
      };
    });

    if (visIo) {
      if (anatomySec) visIo.observe(anatomySec);
      if (revSec) visIo.observe(revSec);
    }
  }

  function applyAnatomy(drawP, driftP) {
    if (!anatomyPath || !anatomyPathLen) return;
    anatomyPath.style.strokeDashoffset = (anatomyPathLen * (1 - drawP)).toFixed(1);
    if (anatomySvg) {
      anatomySvg.style.transform = `translate3d(${((driftP - 0.5) * -64).toFixed(1)}px, ${((driftP - 0.5) * 32).toFixed(1)}px, 0)`;
    }
  }

  function applyReviews(progress) {
    if (revText) revText.setAttribute('startOffset', `${(-progress * 32).toFixed(2)}%`);
    if (revSvg) {
      revSvg.style.transform = `translate3d(${((progress - 0.5) * -48).toFixed(1)}px, ${((progress - 0.5) * 22).toFixed(1)}px, 0)`;
    }
    if (!revSparks) return;
    const rot = -20 + progress * 38;
    const burst = Math.sin(Math.min(1, progress * 1.25) * Math.PI);
    const scale = 0.72 + Math.min(0.42, progress * 0.46) + burst * 0.14;
    const tx = (progress - 0.35) * 18;
    const ty = (progress - 0.45) * -22;
    revSparks.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) rotate(${rot.toFixed(1)}deg) scale(${scale.toFixed(3)})`;
    for (let i = 0; i < revSparkData.length; i++) {
      const item = revSparkData[i];
      const localP = clamp01((progress - 0.06 - item.delay * 1.5) * 1.45);
      const easeP = easeInOut(localP);
      const kick = Math.sin(easeP * Math.PI) * 0.35 + easeP * 0.65;
      item.el.style.strokeDashoffset = (item.len * (1 - easeP)).toFixed(1);
      item.el.style.transform = `translate3d(${(item.dir.dx * kick).toFixed(1)}px, ${(item.dir.dy * kick).toFixed(1)}px, 0) scale(${(0.8 + easeP * 0.3).toFixed(3)})`;
    }
  }

  function applyScribble(sc, drawP, driftP) {
    for (let j = 0; j < sc.strokes.length; j++) {
      const st = sc.strokes[j];
      const segP = clamp01((drawP - st.startAt) / st.span);
      const easeP = easeInOut(segP);
      st.node.style.strokeDashoffset = (st.len * (1 - easeP)).toFixed(1);
    }
    for (let j = 0; j < sc.dots.length; j++) {
      const dotP = clamp01((drawP - 0.74) / 0.26);
      const easeD = easeInOut(dotP);
      const pop = dotP < 1 ? easeD * 1.18 : 1;
      sc.dots[j].style.opacity = Math.min(1, easeD * 1.5).toFixed(2);
      sc.dots[j].style.transform = `scale(${pop.toFixed(3)})`;
    }

    if (sc.mode === 'arrow') {
      const rot = -3 + driftP * 6;
      const tx = (driftP - 0.5) * 28;
      const ty = (driftP - 0.5) * -6;
      sc.el.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) rotate(${rot.toFixed(1)}deg)`;
    } else if (sc.mode === 'float') {
      const rot = 6 - driftP * 12;
      const tx = (driftP - 0.5) * -18;
      sc.el.style.transform = `translate3d(${tx.toFixed(1)}px, ${((driftP - 0.5) * 10).toFixed(1)}px, 0) rotate(${rot.toFixed(1)}deg)`;
    } else if (sc.mode === 'arc') {
      const ty = (driftP - 0.5) * -8;
      const scaleX = 0.94 + Math.min(0.08, drawP * 0.08);
      sc.el.style.transform = `translate3d(0, ${ty.toFixed(1)}px, 0) scaleX(${scaleX.toFixed(3)})`;
    }
  }

  function dampTick(now) {
    dampRafId = 0;
    const dt = Math.min(50, Math.max(4, now - (dampLastTime || now - 16.7)));
    dampLastTime = now;
    const kDraw = 1 - Math.pow(1 - 0.042, dt / 16.67);
    const kDrift = 1 - Math.pow(1 - 0.055, dt / 16.67);
    let active = false;

    if (anatomyPath && anatomyPathLen) {
      const d1 = anatTargetDraw - anatCurDraw;
      const d2 = anatTargetDrift - anatCurDrift;
      if (Math.abs(d1) > 0.0005 || Math.abs(d2) > 0.0005) {
        anatCurDraw = Math.abs(d1) < 0.0005 ? anatTargetDraw : anatCurDraw + d1 * kDraw;
        anatCurDrift = Math.abs(d2) < 0.0005 ? anatTargetDrift : anatCurDrift + d2 * kDrift;
        applyAnatomy(anatCurDraw, anatCurDrift);
        active = true;
      }
    }

    if (revSec) {
      const d = revTargetP - revCurP;
      if (Math.abs(d) > 0.0005) {
        revCurP = Math.abs(d) < 0.0005 ? revTargetP : revCurP + d * kDraw;
        applyReviews(revCurP);
        active = true;
      }
    }

    for (let i = 0; i < scribbles.length; i++) {
      const sc = scribbles[i];
      const d1 = sc.targetDraw - sc.curDraw;
      const d2 = sc.targetDrift - sc.curDrift;
      if (Math.abs(d1) > 0.0005 || Math.abs(d2) > 0.0005) {
        sc.curDraw = Math.abs(d1) < 0.0005 ? sc.targetDraw : sc.curDraw + d1 * kDraw;
        sc.curDrift = Math.abs(d2) < 0.0005 ? sc.targetDrift : sc.curDrift + d2 * kDrift;
        applyScribble(sc, sc.curDraw, sc.curDrift);
        active = true;
      }
    }

    if (active) dampRafId = requestAnimationFrame(dampTick);
    else dampLastTime = 0;
  }

  function wakeScrollDamp() {
    if (!dampRafId) {
      dampLastTime = performance.now();
      dampRafId = requestAnimationFrame(dampTick);
    }
  }

  function updateScrollEffects(scrollY, limit, immediate) {
    // 1. Batch DOM reads first
    const vh = window.innerHeight || 800;
    const anatRect = anatomyVisible && anatomySec && anatomyPathLen ? anatomySec.getBoundingClientRect() : null;
    const revRect = revVisible && revSec ? revSec.getBoundingClientRect() : null;
    for (let i = 0; i < scribbles.length; i++) {
      const sc = scribbles[i];
      sc.rect = sc.visible ? sc.el.getBoundingClientRect() : null;
    }

    // 2. Batch DOM writes & set damped scroll targets
    if (progressBar) {
      const p = limit > 0 ? clamp01(scrollY / limit) : 0;
      progressBar.style.transform = `scaleX(${p})`;
    }

    if (reduced()) return;

    if (scrollY < 1050 && heroBlobs.length) {
      for (let i = 0; i < heroBlobs.length; i++) {
        const factor = i === 0 ? 0.12 : -0.09;
        heroBlobs[i].style.transform = `translate3d(0, ${Math.round(scrollY * factor)}px, 0)`;
      }
    }
    if (scrollY < 1150 && heroShapeScrollY) heroShapeScrollY(scrollY);

    if (anatRect) {
      const progress = clamp01((vh - anatRect.top) / (vh + anatRect.height));
      anatTargetDraw = Math.max(0.05, clamp01((progress - 0.04) * 1.15));
      anatTargetDrift = progress;
      if (immediate) {
        anatCurDraw = anatTargetDraw;
        anatCurDrift = anatTargetDrift;
        applyAnatomy(anatCurDraw, anatCurDrift);
      }
    }

    if (revRect) {
      revTargetP = clamp01((vh - revRect.top) / (vh + revRect.height));
      if (immediate) {
        revCurP = revTargetP;
        applyReviews(revCurP);
      }
    }

    const bottomBoost = limit > 0 ? clamp01((scrollY - (limit - 180)) / 180) : 0;
    for (let i = 0; i < scribbles.length; i++) {
      const sc = scribbles[i];
      if (!sc.rect) continue;
      const baseDraw = clamp01((vh * 0.96 - sc.rect.top) / (vh * 0.64));
      sc.targetDraw = sc.rect.top < vh * 0.72 ? Math.max(baseDraw, bottomBoost) : baseDraw;
      sc.targetDrift = clamp01((vh - sc.rect.top) / (vh + sc.rect.height));
      if (immediate) {
        sc.curDraw = sc.targetDraw;
        sc.curDrift = sc.targetDrift;
        applyScribble(sc, sc.curDraw, sc.curDrift);
      }
    }

    if (!immediate) wakeScrollDamp();
  }

  function initMarquee() {
    const track = document.getElementById('bloomMarqueeTrack');
    if (!track) return;
    const firstGroup = track.querySelector('.marquee-group');
    if (!firstGroup) return;

    function fillTrack() {
      const gw = firstGroup.getBoundingClientRect().width;
      if (!gw) return 0;
      const needed = Math.max(4, Math.ceil((window.innerWidth * 2.5) / gw));
      while (track.children.length < needed) {
        track.appendChild(firstGroup.cloneNode(true));
      }
      return gw;
    }

    let groupW = fillTrack();
    window.addEventListener('resize', () => { groupW = fillTrack(); });
    if (reduced()) return;

    let x = 0;
    let hoverSlow = 1;
    let visible = true;
    let rafId = 0;
    let lastTime = 0;
    const parent = track.parentElement;
    parent.addEventListener('mouseenter', () => { hoverSlow = 0.28; });
    parent.addEventListener('mouseleave', () => { hoverSlow = 1; });

    function wakeMarquee() {
      if (!rafId && visible && !document.hidden) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(loop);
      }
    }

    function loop(now = performance.now()) {
      rafId = 0;
      if (!visible || document.hidden) { lastTime = 0; return; }
      const dt = Math.min(50, Math.max(4, now - (lastTime || now - 16.7)));
      lastTime = now;
      if (!groupW) groupW = fillTrack();
      if (groupW > 0) {
        const boost = Math.min(4, Math.abs(velocity) * 0.12);
        const dir = velocity < -0.5 ? -1 : 1;
        x -= (0.75 + boost) * hoverSlow * dir * (dt / 16.67);
        while (x <= -groupW) x += groupW;
        while (x > 0) x -= groupW;
        track.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0)`;
      }
      rafId = requestAnimationFrame(loop);
    }

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) wakeMarquee();
    });

    if ('IntersectionObserver' in window) {
      new IntersectionObserver((entries) => {
        visible = entries[0].isIntersecting;
        if (visible) wakeMarquee();
      }, { rootMargin: '80px 0px' }).observe(parent);
    } else {
      wakeMarquee();
    }
  }

  function initInteractiveCursor() {
    if (!finePointer() || reduced()) return;

    let canvas = null;
    let ctx = null;
    let badge = null;
    let badgeLabel = null;
    let initialized = false;

    const TRAIL_LEN = 14;
    const points = Array.from({ length: TRAIL_LEN }, () => ({ x: -200, y: -200 }));
    let tx = -200, ty = -200;
    let active = false;
    let radius = 26;
    let targetRadius = 26;
    let themeColor = '#8F4A5C';
    let inFooter = false;
    let rafId = 0;
    let lastTarget = null;
    let hiddenInDrag = false;

    function resizeCanvas() {
      if (!canvas) return;
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      canvas.style.width = window.innerWidth + 'px';
      canvas.style.height = window.innerHeight + 'px';
    }

    function syncThemeColor() {
      const val = getComputedStyle(document.documentElement).getPropertyValue('--md-sys-color-primary').trim();
      if (val) themeColor = val;
    }

    function ensureCursorNodes() {
      if (initialized) return;
      initialized = true;
      canvas = document.createElement('canvas');
      canvas.className = 'bloom-cursor-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      document.body.appendChild(canvas);
      ctx = canvas.getContext('2d');

      badge = document.createElement('div');
      badge.className = 'bloom-cursor-badge';
      badge.setAttribute('aria-hidden', 'true');
      badge.innerHTML = '<span class="bloom-cursor-pill"><span class="cursor-diamond" aria-hidden="true"></span><span class="cursor-label"></span></span>';
      badgeLabel = badge.querySelector('.cursor-label');
      document.body.appendChild(badge);

      resizeCanvas();
      window.addEventListener('resize', resizeCanvas);
      syncThemeColor();
      document.addEventListener('bloom:change', syncThemeColor);
      new MutationObserver(syncThemeColor).observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'data-theme'] });
    }

    function wake() {
      if (!rafId && !document.hidden) rafId = requestAnimationFrame(cursorLoop);
    }

    window.addEventListener('pointermove', (e) => {
      ensureCursorNodes();
      tx = e.clientX;
      ty = e.clientY;
      if (!active) {
        active = true;
        for (let i = 0; i < TRAIL_LEN; i++) { points[i].x = tx; points[i].y = ty; }
        canvas.classList.add('active');
      }

      if (e.target !== lastTarget) {
        lastTarget = e.target;
        inFooter = !!e.target.closest('footer.footer');
        canvas.classList.toggle('on-footer', inFooter);

        const inDragZone = e.target.closest('.drag-viewport');
        const card = e.target.closest('.pcard, .moment-card, .anatomy-center, .matcher-result-card > a');
        const smallCtrl = e.target.closest('.icon-btn.sm, .btn-sm, .chip, .stepper button, .seed-dot, .switch, .checkbox, .radio, .breadcrumb a, .footer ul a');
        const stdBtn = e.target.closest('.icon-btn, .btn:not(.btn-lg):not(.btn-xl), .app-nav a, .tab, .segmented button');
        const largeBtn = e.target.closest('.btn-lg, .btn-xl, .fab');

        hiddenInDrag = !!(inDragZone && !smallCtrl && !stdBtn && !largeBtn);
        const inCard = !!(card && !smallCtrl && !stdBtn && !largeBtn && !hiddenInDrag);
        if (hiddenInDrag) {
          canvas.classList.remove('active');
          badge.classList.remove('active', 'pressed');
          return;
        }
        canvas.classList.toggle('active', !inCard);

        if (smallCtrl) {
          targetRadius = 10;
          badge.classList.remove('active', 'pressed');
        } else if (stdBtn) {
          const r = stdBtn.getBoundingClientRect();
          targetRadius = Math.min(r.width, r.height) <= 44 ? 12 : 15;
          badge.classList.remove('active', 'pressed');
        } else if (largeBtn) {
          targetRadius = 19;
          badge.classList.remove('active', 'pressed');
        } else if (inCard) {
          targetRadius = 18;
          badgeLabel.textContent = B.i18n && B.i18n.lang() === 'en' ? 'VIEW' : 'LIHAT';
          badge.classList.add('active');
        } else {
          targetRadius = 25;
          badge.classList.remove('active', 'pressed');
        }
      } else if (hiddenInDrag) {
        return;
      }
      wake();
    }, { passive: true });

    window.addEventListener('pointerdown', () => {
      if (badge && badge.classList.contains('active')) badge.classList.add('pressed');
    }, { passive: true });
    window.addEventListener('pointerup', () => badge && badge.classList.remove('pressed'), { passive: true });
    window.addEventListener('pointercancel', () => badge && badge.classList.remove('pressed'), { passive: true });

    function resetCursor() {
      active = false;
      lastTarget = null;
      hiddenInDrag = false;
      if (canvas && ctx) {
        canvas.classList.remove('active');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
      if (badge) badge.classList.remove('active', 'pressed');
    }
    document.addEventListener('mouseleave', resetCursor);
    window.addEventListener('pageshow', resetCursor);

    function cursorLoop() {
      rafId = 0;
      if (!ctx || !canvas) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (!active) return;

      points[0].x += (tx - points[0].x) * 0.44;
      points[0].y += (ty - points[0].y) * 0.44;
      let maxDelta = Math.abs(tx - points[0].x) + Math.abs(ty - points[0].y);

      for (let i = 1; i < TRAIL_LEN; i++) {
        const dx = points[i - 1].x - points[i].x;
        const dy = points[i - 1].y - points[i].y;
        points[i].x += dx * 0.5;
        points[i].y += dy * 0.5;
        maxDelta += Math.abs(dx) + Math.abs(dy);
      }
      radius += (targetRadius - radius) * 0.28;
      maxDelta += Math.abs(targetRadius - radius);

      const activeColor = inFooter ? '#FFFFFF' : themeColor;
      ctx.strokeStyle = activeColor;
      ctx.fillStyle = activeColor;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = radius * 2;

      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < TRAIL_LEN - 1; i++) {
        const xc = (points[i].x + points[i + 1].x) * 0.5;
        const yc = (points[i].y + points[i + 1].y) * 0.5;
        ctx.quadraticCurveTo(points[i].x, points[i].y, xc, yc);
      }
      ctx.lineTo(points[TRAIL_LEN - 1].x, points[TRAIL_LEN - 1].y);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(points[0].x, points[0].y, radius, 0, Math.PI * 2);
      ctx.fill();

      badge.style.transform = `translate3d(${points[0].x.toFixed(1)}px, ${points[0].y.toFixed(1)}px, 0) translate(-50%, -50%)`;

      // Stop RAF automatically once the ribbon has settled to save CPU/GPU
      if (maxDelta > 0.3) wake();
    }
  }

  function normalizePath(pathname) {
    const clean = String(pathname || '/').replace(/\/index\.html$/i, '/');
    return clean === '' ? '/' : clean;
  }

  function getHeaderOffset() {
    const bar = document.querySelector('.app-bar');
    return -((bar ? bar.offsetHeight : 72) + 16);
  }

  function revealElementTree(el) {
    if (!el) return;
    if (el.classList?.contains('reveal')) el.classList.add('in');
    el.querySelectorAll?.('.reveal').forEach((r) => r.classList.add('in'));
    if (el.hasAttribute?.('data-mask-reveal')) el.classList.add('mask-in');
    el.querySelectorAll?.('[data-mask-reveal]').forEach((m) => m.classList.add('mask-in'));
  }

  let wakeLenisRaf = null;
  let userHasScrolled = false;

  function scrollToHash(hash = window.location.hash, opts = {}) {
    if (!hash || hash === '#') return false;
    let target = null;
    try { target = document.querySelector(hash); } catch (_) { return false; }
    if (!target) return false;
    revealElementTree(target);
    const offset = getHeaderOffset();
    const top = Math.max(0, target.getBoundingClientRect().top + window.scrollY + offset);
    if (lenis && !reduced()) {
      if (opts.immediate) {
        lenis.scrollTo(top, { immediate: true, force: true });
      } else {
        lenis.scrollTo(target, {
          offset,
          duration: 0.72,
          easing: (t) => 1 - Math.pow(1 - t, 4),
        });
      }
      if (wakeLenisRaf) wakeLenisRaf();
    } else {
      window.scrollTo({ top, behavior: opts.immediate || reduced() ? 'auto' : 'smooth' });
    }
    updateScrollEffects(top, Math.max(0, document.documentElement.scrollHeight - window.innerHeight), true);
    B.ui?.syncAppBar?.(top);
    return true;
  }

  function alignHash(opts = {}) {
    if (userHasScrolled && !opts.force) return false;
    if (!window.location.hash || window.location.hash === '#') return false;
    return scrollToHash(window.location.hash, { immediate: opts.immediate !== false });
  }

  function setupAnchorLinks() {
    const markUserScrolled = () => { userHasScrolled = true; };
    window.addEventListener('wheel', markUserScrolled, { passive: true, once: true });
    window.addEventListener('touchmove', markUserScrolled, { passive: true, once: true });

    document.addEventListener('click', (e) => {
      if (e.defaultPrevented) return;
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest('a[href]');
      if (!a) return;
      const raw = (a.getAttribute('href') || '').trim();
      if (!raw || raw === '#' || raw.startsWith('javascript:')) return;

      let dest;
      try { dest = new URL(a.href, window.location.href); } catch (_) { return; }
      if (!dest.hash || dest.hash === '#') return;
      if (dest.protocol !== window.location.protocol) return;
      if (dest.protocol !== 'file:' && dest.host !== window.location.host) return;
      if (normalizePath(dest.pathname) !== normalizePath(window.location.pathname) || dest.search !== window.location.search) return;

      let target = null;
      try { target = document.querySelector(dest.hash); } catch (_) { return; }
      if (!target) return;

      e.preventDefault();
      B.ui?.closeMenus?.();
      const drawerScrim = document.querySelector('.drawer-scrim');
      if (drawerScrim) drawerScrim.click();

      if (window.location.hash !== dest.hash) {
        try { history.pushState(null, '', dest.hash); } catch (_) {}
      }
      userHasScrolled = false;
      scrollToHash(dest.hash, { immediate: false });
    });
  }

  let maskUid = 0;
  async function initFeelingHandwriting() {
    const el = document.querySelector('.hero-title .italic-accent');
    if (!el || el.dataset.handwritten) return;
    const rawText = (el.textContent || 'Feeling.').trim();
    if (reduced() || typeof Element === 'undefined' || !('animate' in Element.prototype)) return;

    el.dataset.handwritten = 'pending';
    el.style.opacity = '0';

    try {
      if (document.fonts) {
        const fontWait = Promise.all([
          document.fonts.load('700 64px "Corinthia"').catch(() => {}),
          document.fonts.ready,
        ]);
        await Promise.race([fontWait, new Promise((r) => setTimeout(r, 1400))]);
      }
    } catch (_) {}

    if (!el.isConnected) return;
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'feeling-svg');
    svg.setAttribute('aria-hidden', 'true');

    const textEl = document.createElementNS(NS, 'text');
    textEl.setAttribute('class', 'feeling-svg-text');
    textEl.setAttribute('x', '0');
    textEl.setAttribute('y', '0');
    textEl.setAttribute('font-size', '100');
    textEl.textContent = rawText;

    el.textContent = '';
    const sr = document.createElement('span');
    sr.className = 'sr-only';
    sr.textContent = rawText;
    el.appendChild(sr);
    el.appendChild(svg);
    svg.appendChild(textEl);

    const box = typeof textEl.getBBox === 'function' ? textEl.getBBox() : null;
    if (!box || !box.width || !box.height) {
      el.textContent = rawText;
      el.style.opacity = '1';
      el.dataset.handwritten = 'fallback';
      return;
    }

    const pad = 18;
    const vx = box.x - pad;
    const vy = box.y - pad;
    const vw = box.width + pad * 2;
    const vh = box.height + pad * 2;
    const unusedTop = Math.max(0, -64 - vy);
    svg.setAttribute('viewBox', `${vx.toFixed(1)} ${vy.toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}`);
    svg.style.width = `${(vw / 100).toFixed(3)}em`;
    svg.style.height = `${(vh / 100).toFixed(3)}em`;
    svg.style.verticalAlign = `${-((box.y + box.height + pad) / 100).toFixed(3)}em`;
    if (unusedTop > 0) svg.style.marginTop = `${-(unusedTop / 100).toFixed(3)}em`;
    el.classList.add('is-handwritten');

    const defs = document.createElementNS(NS, 'defs');
    const filterId = `feelingSoft-${++maskUid}`;
    const filter = document.createElementNS(NS, 'filter');
    filter.setAttribute('id', filterId);
    filter.setAttribute('x', '-15%');
    filter.setAttribute('y', '-15%');
    filter.setAttribute('width', '130%');
    filter.setAttribute('height', '130%');
    const blur = document.createElementNS(NS, 'feGaussianBlur');
    blur.setAttribute('stdDeviation', '1.1');
    filter.appendChild(blur);
    defs.appendChild(filter);

    const maskId = `feelingMask-${maskUid}`;
    const mask = document.createElementNS(NS, 'mask');
    mask.setAttribute('id', maskId);
    mask.setAttribute('maskUnits', 'userSpaceOnUse');
    mask.setAttribute('x', vx.toFixed(1));
    mask.setAttribute('y', vy.toFixed(1));
    mask.setAttribute('width', vw.toFixed(1));
    mask.setAttribute('height', vh.toFixed(1));

    const maskGroup = document.createElementNS(NS, 'g');
    maskGroup.setAttribute('filter', `url(#${filterId})`);

    // Measure actual per-glyph advance X positions relative to font baseline y = 0 (at font-size=100 -> 100 units/em)
    const defaultStartX = [0, 82.4, 108.8, 135.2, 162.4, 186.3, 222.5, 254.1];
    const charX = [];
    for (let k = 0; k < rawText.length; k++) {
      let sx = defaultStartX[k] != null ? defaultStartX[k] : (box.x + (box.width * k) / Math.max(1, rawText.length));
      if (typeof textEl.getStartPositionOfChar === 'function') {
        try { sx = textEl.getStartPositionOfChar(k).x; } catch (_) {}
      }
      charX.push(sx);
    }
    const scaleX = defaultStartX[7] > 0 && charX.length >= 8 ? (charX[7] - charX[0]) / (defaultStartX[7] - defaultStartX[0]) : box.width / 273;
    const gx = (ttfX, chIdx = 0) => {
      const refBase = defaultStartX[chIdx] || 0;
      const curBase = charX[chIdx] != null ? charX[chIdx] : charX[0] + refBase * scaleX;
      return (curBase + (ttfX - refBase) * scaleX).toFixed(1);
    };
    const gy = (ttfSvgY) => ttfSvgY.toFixed(1);

    // Coordinates anchored strictly to font baseline (y=0) & Corinthia 700 unitsPerEm=1000/10
    const strokes = [
      {
        // 1. F vertical slanted spine (top peak -> curly base foot)
        d: `M ${gx(78, 0)} ${gy(-52)} C ${gx(65, 0)} ${gy(-34)}, ${gx(53, 0)} ${gy(-16)}, ${gx(46, 0)} ${gy(-1)} C ${gx(45, 0)} ${gy(3)}, ${gx(53, 0)} ${gy(3)}, ${gx(57, 0)} ${gy(0)}`,
        sw: 19, dur: 280, delay: 100,
      },
      {
        // 2. F single continuous sweeping bow loop & crossbar (top-right serif -> top arch -> far-left turnaround curl -> bottom crossbar)
        d: [
          `M ${gx(106, 0)} ${gy(-47)}`,
          `C ${gx(80, 0)} ${gy(-47)}, ${gx(54, 0)} ${gy(-49)}, ${gx(30, 0)} ${gy(-48)}`,
          `C ${gx(10, 0)} ${gy(-47)}, ${gx(2.5, 0)} ${gy(-40)}, ${gx(3.2, 0)} ${gy(-34)}`,
          `C ${gx(3.8, 0)} ${gy(-28)}, ${gx(14, 0)} ${gy(-24)}, ${gx(34, 0)} ${gy(-22.8)}`,
          `C ${gx(52, 0)} ${gy(-22)}, ${gx(70, 0)} ${gy(-23.5)}, ${gx(84, 0)} ${gy(-25.5)}`,
        ].join(' '),
        sw: 17, dur: 560, delay: 300,
      },
      {
        // 3. Unbroken cursive body: e -> e -> tall l loop -> i stem -> n -> g bowl & deep descender loop
        d: [
          `M ${gx(88, 1)} ${gy(-12)}`,
          `C ${gx(94, 1)} ${gy(-17)}, ${gx(105, 1)} ${gy(-25)}, ${gx(101, 1)} ${gy(-25)}`,
          `C ${gx(93, 1)} ${gy(-25)}, ${gx(89, 1)} ${gy(-3)}, ${gx(99, 1)} ${gy(-2)}`,
          `C ${gx(106, 1)} ${gy(-2)}, ${gx(111, 1)} ${gy(-7)}, ${gx(114, 2)} ${gy(-12)}`,
          `C ${gx(121, 2)} ${gy(-17)}, ${gx(131, 2)} ${gy(-25)}, ${gx(127, 2)} ${gy(-25)}`,
          `C ${gx(119, 2)} ${gy(-25)}, ${gx(116, 2)} ${gy(-3)}, ${gx(125, 2)} ${gy(-2)}`,
          `C ${gx(133, 2)} ${gy(-2)}, ${gx(138, 2)} ${gy(-7)}, ${gx(144, 3)} ${gy(-13)}`,
          `C ${gx(157, 3)} ${gy(-26)}, ${gx(174, 3)} ${gy(-46)}, ${gx(181, 3)} ${gy(-58)}`,
          `C ${gx(183, 3)} ${gy(-60)}, ${gx(171, 3)} ${gy(-50)}, ${gx(151, 3)} ${gy(-22)}`,
          `C ${gx(144, 3)} ${gy(-10)}, ${gx(146, 3)} ${gy(0)}, ${gx(162, 4)} ${gy(-8)}`,
          `C ${gx(168, 4)} ${gy(-14)}, ${gx(176, 4)} ${gy(-20)}, ${gx(173, 4)} ${gy(-16)}`,
          `C ${gx(168, 4)} ${gy(-8)}, ${gx(168, 4)} ${gy(0)}, ${gx(184, 5)} ${gy(-8)}`,
          `C ${gx(190, 5)} ${gy(-16)}, ${gx(198, 5)} ${gy(-23)}, ${gx(194, 5)} ${gy(-12)}`,
          `C ${gx(189, 5)} ${gy(-2)}, ${gx(194, 5)} ${gy(-1)}, ${gx(203, 5)} ${gy(-12)}`,
          `C ${gx(210, 5)} ${gy(-21)}, ${gx(218, 5)} ${gy(-23)}, ${gx(213, 5)} ${gy(-9)}`,
          `C ${gx(208, 5)} ${gy(0)}, ${gx(217, 5)} ${gy(0)}, ${gx(229, 6)} ${gy(-11)}`,
          `C ${gx(237, 6)} ${gy(-18)}, ${gx(249, 6)} ${gy(-25)}, ${gx(247, 6)} ${gy(-21)}`,
          `C ${gx(242, 6)} ${gy(-18)}, ${gx(232, 6)} ${gy(-5)}, ${gx(238, 6)} ${gy(-2)}`,
          `C ${gx(246, 6)} ${gy(-2)}, ${gx(254, 6)} ${gy(-16)}, ${gx(251, 6)} ${gy(-6)}`,
          `C ${gx(244, 6)} ${gy(15)}, ${gx(227, 6)} ${gy(38)}, ${gx(211, 6)} ${gy(38)}`,
          `C ${gx(192, 6)} ${gy(38)}, ${gx(193, 6)} ${gy(16)}, ${gx(254, 6)} ${gy(-2)}`,
        ].join(' '),
        sw: 22, dur: 1460, delay: 780,
      },
    ];

    const animNodes = [];
    for (const s of strokes) {
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('d', s.d);
      p.setAttribute('fill', 'none');
      p.setAttribute('stroke', '#fff');
      p.setAttribute('stroke-width', String(s.sw));
      p.setAttribute('stroke-linecap', 'round');
      p.setAttribute('stroke-linejoin', 'round');
      const rawLen = p.getTotalLength ? p.getTotalLength() : vw;
      const dashLen = rawLen + s.sw + 14;
      p.style.strokeDasharray = `${dashLen.toFixed(1)}`;
      p.style.strokeDashoffset = `${dashLen.toFixed(1)}`;
      p.style.visibility = 'hidden';
      maskGroup.appendChild(p);
      animNodes.push({ node: p, kind: 'path', dashLen, dur: s.dur, delay: s.delay });
    }

    // 4. Dot on i & 5. Period . (hidden until exact pen tap moment so zero premature caps leak)
    const dots = [
      { cx: gx(182.2, 4), cy: gy(-30.3), r: '8', dur: 150, delay: 2080 },
      { cx: gx(269.9, 7), cy: gy(-1.6), r: '8', dur: 160, delay: 2240 },
    ];
    for (const dt of dots) {
      const c = document.createElementNS(NS, 'circle');
      c.setAttribute('cx', dt.cx);
      c.setAttribute('cy', dt.cy);
      c.setAttribute('r', dt.r);
      c.setAttribute('fill', '#fff');
      c.style.transformBox = 'fill-box';
      c.style.transformOrigin = 'center';
      c.style.transform = 'scale(0)';
      c.style.visibility = 'hidden';
      maskGroup.appendChild(c);
      animNodes.push({ node: c, kind: 'dot', dur: dt.dur, delay: dt.delay });
    }

    mask.appendChild(maskGroup);

    const settleRect = document.createElementNS(NS, 'rect');
    settleRect.setAttribute('x', vx.toFixed(1));
    settleRect.setAttribute('y', vy.toFixed(1));
    settleRect.setAttribute('width', vw.toFixed(1));
    settleRect.setAttribute('height', vh.toFixed(1));
    settleRect.setAttribute('fill', '#fff');
    settleRect.style.opacity = '0';
    mask.appendChild(settleRect);

    defs.appendChild(mask);
    svg.insertBefore(defs, textEl);
    textEl.setAttribute('mask', `url(#${maskId})`);

    el.style.opacity = '1';
    el.dataset.handwritten = 'done';

    for (const item of animNodes) {
      if (item.kind === 'path') {
        item.node.animate(
          [
            { strokeDashoffset: `${item.dashLen.toFixed(1)}`, visibility: 'visible', offset: 0 },
            { strokeDashoffset: '0', visibility: 'visible', offset: 1 },
          ],
          { duration: item.dur, delay: item.delay, easing: 'cubic-bezier(0.25, 0.08, 0.25, 1)', fill: 'forwards' }
        );
      } else {
        item.node.animate(
          [
            { transform: 'scale(0)', visibility: 'visible', offset: 0 },
            { transform: 'scale(1)', visibility: 'visible', offset: 1 },
          ],
          { duration: item.dur, delay: item.delay, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)', fill: 'forwards' }
        );
      }
    }
    settleRect.animate(
      [{ opacity: 0 }, { opacity: 1 }],
      { duration: 280, delay: 2320, easing: 'ease-out', fill: 'forwards' }
    );
  }

  let maskRevealIo = null;
  let maskLastW = 0;

  function buildMaskLines(el, forceFromDom) {
    if (!el || !el.isConnected) return;
    if (forceFromDom) {
      el.dataset.maskRaw = (el.textContent || '').replace(/\s+/g, ' ').trim();
    } else if (!el.dataset.maskRaw) {
      el.dataset.maskRaw = (el.textContent || '').replace(/\s+/g, ' ').trim();
    }
    const text = el.dataset.maskRaw;
    if (!text) return;

    if (reduced()) {
      el.textContent = text;
      el.classList.add('mask-in');
      return;
    }

    if (el.offsetWidth <= 0) {
      el.textContent = text;
      return;
    }

    if (el.dataset.maskDelay) {
      el.style.setProperty('--mask-delay', `${Number(el.dataset.maskDelay) || 0}ms`);
    }

    const words = text.split(' ').filter(Boolean);
    const frag = document.createDocumentFragment();
    const wSpans = [];
    for (let i = 0; i < words.length; i++) {
      if (i > 0) frag.appendChild(document.createTextNode(' '));
      const ws = document.createElement('span');
      ws.style.display = 'inline-block';
      ws.textContent = words[i];
      frag.appendChild(ws);
      wSpans.push(ws);
    }
    el.textContent = '';
    el.appendChild(frag);

    // Batch layout reads
    const lines = [];
    let curTop = null;
    let curLine = [];
    for (let i = 0; i < wSpans.length; i++) {
      const top = wSpans[i].offsetTop;
      if (curTop === null || Math.abs(top - curTop) <= 4) {
        if (curTop === null) curTop = top;
        curLine.push(words[i]);
      } else {
        lines.push(curLine);
        curLine = [words[i]];
        curTop = top;
      }
    }
    if (curLine.length) lines.push(curLine);

    const outFrag = document.createDocumentFragment();
    for (let li = 0; li < lines.length; li++) {
      const outer = document.createElement('span');
      outer.className = 'mask-line';
      outer.style.setProperty('--li', String(li));
      const inner = document.createElement('span');
      inner.className = 'mask-line-inner';
      inner.textContent = lines[li].join(' ');
      outer.appendChild(inner);
      outFrag.appendChild(outer);
    }
    el.textContent = '';
    el.appendChild(outFrag);
  }

  async function initTextMaskReveals() {
    const els = [...document.querySelectorAll('[data-mask-reveal]')];
    if (!els.length) return;

    if (reduced()) {
      els.forEach((el) => el.classList.add('mask-in'));
      return;
    }

    for (const el of els) {
      el.dataset.maskRaw = (el.textContent || '').replace(/\s+/g, ' ').trim();
      el.style.visibility = 'hidden';
    }

    try {
      if (document.fonts && document.fonts.status !== 'loaded' && document.fonts.ready) {
        await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 180))]);
      }
    } catch (_) {}

    maskLastW = window.innerWidth;
    for (const el of els) {
      buildMaskLines(el, false);
      el.style.visibility = '';
    }
    alignHash({ immediate: true });

    if ('IntersectionObserver' in window) {
      if (maskRevealIo) maskRevealIo.disconnect();
      maskRevealIo = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) {
            if (ptHoldingReveal) {
              if (!ptDeferredMasks.includes(en.target)) ptDeferredMasks.push(en.target);
            } else {
              en.target.classList.add('mask-in');
            }
            maskRevealIo.unobserve(en.target);
          }
        });
      }, { threshold: 0.12, rootMargin: '0px 0px -32px 0px' });

      requestAnimationFrame(() => {
        for (const el of els) {
          if (!el.classList.contains('mask-in')) maskRevealIo.observe(el);
        }
      });
    } else {
      requestAnimationFrame(() => {
        for (const el of els) {
          if (ptHoldingReveal) {
            if (!ptDeferredMasks.includes(el)) ptDeferredMasks.push(el);
          } else {
            el.classList.add('mask-in');
          }
        }
      });
    }
  }

  function rebuildTextMasks(forceFromDom) {
    const els = [...document.querySelectorAll('[data-mask-reveal]')];
    for (const el of els) {
      buildMaskLines(el, forceFromDom);
      if (forceFromDom) el.classList.remove('mask-in');
    }
    if (forceFromDom) {
      requestAnimationFrame(() => {
        for (const el of els) {
          if (maskRevealIo) maskRevealIo.observe(el);
          else el.classList.add('mask-in');
        }
      });
    }
  }

  let maskResizeTimer = 0;
  window.addEventListener('resize', () => {
    if (window.innerWidth === maskLastW) return;
    maskLastW = window.innerWidth;
    clearTimeout(maskResizeTimer);
    maskResizeTimer = setTimeout(() => rebuildTextMasks(false), 180);
  });

  // ---------- Agrumea-inspired slow gentle cross-page curtain transition ----------
  let ptLayer = null;
  let ptPanel = null;
  let ptCoverTimer = 0;
  let ptLiftTimer = 0;
  let ptRevealTimer = 0;
  let ptNavigating = false;
  let ptHoldingReveal = false;
  let ptDeferredMasks = [];
  let ptCoverListener = null;
  let ptLiftListener = null;

  function readCssMs(prop, fallback) {
    try {
      const raw = getComputedStyle(document.documentElement).getPropertyValue(prop).trim();
      if (!raw) return fallback;
      if (raw.endsWith('ms')) return parseFloat(raw) || fallback;
      if (raw.endsWith('s')) return (parseFloat(raw) || (fallback / 1000)) * 1000;
      return parseFloat(raw) || fallback;
    } catch (_) {
      return fallback;
    }
  }

  function ensureTransitionLayer() {
    if (ptLayer && ptLayer.isConnected) return ptLayer;
    ptLayer = document.querySelector('.page-transition');
    if (!ptLayer) {
      ptLayer = document.createElement('div');
      ptLayer.className = 'page-transition';
      ptLayer.setAttribute('aria-hidden', 'true');
      ptLayer.innerHTML = '<div class="page-transition__panel"></div><div class="page-transition__line"></div>';
      document.body.appendChild(ptLayer);
    }
    ptPanel = ptLayer.querySelector('.page-transition__panel');
    return ptLayer;
  }

  function flushDeferredReveals() {
    ptHoldingReveal = false;
    if (ptDeferredMasks.length) {
      const queued = ptDeferredMasks.splice(0, ptDeferredMasks.length);
      queued.forEach((el) => el.classList.add('mask-in'));
    }
    if (heroShapesReveal) heroShapesReveal();
  }

  // ---------- Shared Google Material You / M3 Expressive Shape Definitions ----------
  const M3_N_PTS = 24;
  const M3_TWO_PI = Math.PI * 2;

  function sampleM3(radiusFn, radius = 82, phase = 0) {
    const pts = [];
    for (let i = 0; i < M3_N_PTS; i++) {
      const a = (i / M3_N_PTS) * M3_TWO_PI + phase;
      const r = radius * radiusFn(a);
      pts.push(100 + r * Math.cos(a), 100 + r * Math.sin(a));
    }
    return pts;
  }

  const M3_SHAPES = {
    clover4: sampleM3((a) => 0.72 + 0.28 * Math.cos(4 * a), 84, Math.PI / 4),
    cookie6: sampleM3((a) => 0.84 + 0.16 * Math.cos(6 * a), 83),
    cookie9: sampleM3((a) => 0.88 + 0.12 * Math.cos(9 * a), 84),
    verySunny: sampleM3((a) => 0.86 + 0.14 * Math.pow(Math.abs(Math.cos(4 * a)), 1.4), 85),
    softBurst: sampleM3((a) => 0.87 + 0.13 * Math.cos(8 * a), 84),
    squircle: sampleM3((a) => Math.pow(Math.pow(Math.abs(Math.cos(a)), 3.2) + Math.pow(Math.abs(Math.sin(a)), 3.2), -1 / 3.2), 76, Math.PI / 4),
    arch5: sampleM3((a) => 0.86 + 0.14 * Math.cos(5 * a), 82, -Math.PI / 2),
    pill: sampleM3((a) => 0.68 + 0.28 * Math.cos(2 * a - 0.5), 84),
    diamond: sampleM3((a) => Math.pow(Math.pow(Math.abs(Math.cos(a)), 1.65) + Math.pow(Math.abs(Math.sin(a)), 1.65), -1 / 1.65), 86, Math.PI / 4),
  };

  // ---------- Agrumea-inspired Opening Preloader (Falling Static M3 Shapes + Curtain Lift) ----------
  function drawSmoothM3Canvas(ctx, coords, scale) {
    const n = coords.length >> 1;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const i0 = ((i - 1 + n) % n) * 2;
      const i1 = i * 2;
      const i2 = ((i + 1) % n) * 2;
      const i3 = ((i + 2) % n) * 2;
      const x0 = (coords[i0] - 100) * scale;
      const y0 = (coords[i0 + 1] - 100) * scale;
      const x1 = (coords[i1] - 100) * scale;
      const y1 = (coords[i1 + 1] - 100) * scale;
      const x2 = (coords[i2] - 100) * scale;
      const y2 = (coords[i2 + 1] - 100) * scale;
      const x3 = (coords[i3] - 100) * scale;
      const y3 = (coords[i3 + 1] - 100) * scale;
      const cp1x = x1 + (x2 - x0) / 6;
      const cp1y = y1 + (y2 - y0) / 6;
      const cp2x = x2 - (x3 - x1) / 6;
      const cp2y = y2 - (y3 - y1) / 6;
      if (i === 0) ctx.moveTo(x1, y1);
      ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, x2, y2);
    }
    ctx.closePath();
  }

  function buildM3Path2D(coords) {
    if (typeof Path2D === 'undefined') return null;
    const p = new Path2D();
    const n = coords.length >> 1;
    const s = 1 / 84;
    for (let i = 0; i < n; i++) {
      const i0 = ((i - 1 + n) % n) * 2;
      const i1 = i * 2;
      const i2 = ((i + 1) % n) * 2;
      const i3 = ((i + 2) % n) * 2;
      const x0 = (coords[i0] - 100) * s;
      const y0 = (coords[i0 + 1] - 100) * s;
      const x1 = (coords[i1] - 100) * s;
      const y1 = (coords[i1 + 1] - 100) * s;
      const x2 = (coords[i2] - 100) * s;
      const y2 = (coords[i2 + 1] - 100) * s;
      const x3 = (coords[i3] - 100) * s;
      const y3 = (coords[i3 + 1] - 100) * s;
      const cp1x = x1 + (x2 - x0) / 6;
      const cp1y = y1 + (y2 - y0) / 6;
      const cp2x = x2 - (x3 - x1) / 6;
      const cp2y = y2 - (y3 - y1) / 6;
      if (i === 0) p.moveTo(x1, y1);
      p.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, x2, y2);
    }
    p.closePath();
    return p;
  }

  function initOpeningPreloader() {
    const isHome = document.body?.dataset?.page === 'home';
    const active = document.documentElement.classList.contains('bloom-preloader-active');
    if (!isHome || !active || reduced()) {
      document.documentElement.classList.remove('bloom-preloader-active');
      if (window.__bloomPreloaderFailsafe) {
        clearTimeout(window.__bloomPreloaderFailsafe);
        window.__bloomPreloaderFailsafe = 0;
      }
      return false;
    }

    if (window.__bloomPreloaderFailsafe) {
      clearTimeout(window.__bloomPreloaderFailsafe);
      window.__bloomPreloaderFailsafe = 0;
    }

    ptHoldingReveal = true;

    const root = document.createElement('div');
    root.className = 'bloom-preloader';
    root.setAttribute('aria-hidden', 'true');
    root.innerHTML =
      '<div class="bloom-preloader__counter">0%</div>' +
      '<canvas class="bloom-preloader__canvas"></canvas>' +
      '<div class="bloom-preloader__line"></div>';
    document.body.appendChild(root);

    const counterEl = root.querySelector('.bloom-preloader__counter');
    const canvas = root.querySelector('.bloom-preloader__canvas');
    const ctx = canvas.getContext('2d');

    const cs = getComputedStyle(document.documentElement);
    const palette = [
      cs.getPropertyValue('--md-sys-color-primary').trim() || '#8f4a5c',
      cs.getPropertyValue('--md-sys-color-primary-container').trim() || '#ffd9e1',
      cs.getPropertyValue('--md-sys-color-secondary').trim() || '#74565d',
      cs.getPropertyValue('--md-sys-color-secondary-container').trim() || '#ffd9e0',
      cs.getPropertyValue('--md-sys-color-tertiary').trim() || '#7c5635',
      cs.getPropertyValue('--md-sys-color-tertiary-container').trim() || '#ffdcc0',
    ];

    const shapeList = Object.values(M3_SHAPES);
    const shapePaths = shapeList.map((coords) => buildM3Path2D(coords));
    let vw = window.innerWidth || 1280;
    let vh = window.innerHeight || 720;
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    function resizeCanvas() {
      vw = window.innerWidth || 1280;
      vh = window.innerHeight || 720;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(vw * dpr);
      canvas.height = Math.round(vh * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    const totalShapes = vw < 640 ? 10 : 14;
    const minDim = Math.min(vw, vh);
    const bodies = [];
    let spawned = 0;

    function spawnBody(index) {
      const sizeTier = index % 4 === 0 ? 1.28 : index % 3 === 0 ? 0.82 : 1.02;
      const radius = Math.max(46, Math.min(152, minDim * 0.135 * sizeTier * (0.9 + Math.random() * 0.22)));
      const margin = Math.min(vw * 0.12, radius * 0.75);
      const x = margin + Math.random() * Math.max(40, vw - margin * 2);
      const y = -radius * (1.2 + Math.random() * 1.4);
      const shapeIdx = index % shapeList.length;
      bodies.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 110,
        vy: 110 + Math.random() * 140,
        angle: Math.random() * M3_TWO_PI,
        va: (Math.random() - 0.5) * 0.4,
        r: radius,
        mass: radius * radius,
        shape: shapeList[shapeIdx],
        path2d: shapePaths[shapeIdx],
        color: palette[(index * 5 + Math.floor(Math.random() * 2)) % palette.length],
      });
    }

    const GRAVITY = 1500;
    const RESTITUTION = 0.28;
    const FLOOR_FRICTION = 0.82;
    const AIR_DAMP = 0.995;
    const ANG_DAMP = 0.93;

    function stepPhysics(dt) {
      for (let i = 0; i < bodies.length; i++) {
        const b = bodies[i];
        b.vy += GRAVITY * dt;
        b.vx *= AIR_DAMP;
        b.vy *= AIR_DAMP;
        b.va *= ANG_DAMP;
        if (Math.abs(b.va) < 0.01) b.va = 0;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.angle += b.va * dt;
      }

      for (let iter = 0; iter < 2; iter++) {
        for (let i = 0; i < bodies.length; i++) {
          const a = bodies[i];
          for (let j = i + 1; j < bodies.length; j++) {
            const b = bodies[j];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const minDist = (a.r + b.r) * 0.92;
            const distSq = dx * dx + dy * dy;
            if (distSq >= minDist * minDist || distSq < 0.0001) continue;

            const dist = Math.sqrt(distSq);
            const nx = dx / dist;
            const ny = dy / dist;
            const overlap = minDist - dist;
            const totalMass = a.mass + b.mass;
            const ratioA = b.mass / totalMass;
            const ratioB = a.mass / totalMass;

            a.x -= nx * overlap * ratioA;
            a.y -= ny * overlap * ratioA;
            b.x += nx * overlap * ratioB;
            b.y += ny * overlap * ratioB;

            const rvx = b.vx - a.vx;
            const rvy = b.vy - a.vy;
            const velAlongNormal = rvx * nx + rvy * ny;
            if (velAlongNormal < 0) {
              const impulse = (-(1 + RESTITUTION) * velAlongNormal) / (1 / a.mass + 1 / b.mass);
              const ix = impulse * nx;
              const iy = impulse * ny;
              a.vx -= ix / a.mass;
              a.vy -= iy / a.mass;
              b.vx += ix / b.mass;
              b.vy += iy / b.mass;

              const tx = -ny;
              const ty = nx;
              const vt = rvx * tx + rvy * ty;
              a.va -= (vt * 0.00025) * ratioA;
              b.va += (vt * 0.00025) * ratioB;
            }
          }

          const effR = a.r * 0.92;
          if (a.y + effR >= vh - 1) {
            a.y = vh - effR;
            if (a.vy > 0) a.vy = -a.vy * RESTITUTION;
            a.vx *= FLOOR_FRICTION;
            if (Math.abs(a.vx) < 6) a.vx = 0;
            a.va *= 0.65;
            if (Math.abs(a.va) < 0.04) a.va = 0;
            if (Math.abs(a.vy) < 18) a.vy = 0;
          }
          if (a.x - effR < 0) {
            a.x = effR;
            if (a.vx < 0) a.vx = -a.vx * RESTITUTION;
          } else if (a.x + effR > vw) {
            a.x = vw - effR;
            if (a.vx > 0) a.vx = -a.vx * RESTITUTION;
          }
        }
      }
    }

    function renderShapes() {
      ctx.clearRect(0, 0, vw, vh);
      for (let i = 0; i < bodies.length; i++) {
        const b = bodies[i];
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.angle);
        ctx.fillStyle = b.color;
        if (b.path2d) {
          ctx.scale(b.r, b.r);
          ctx.fill(b.path2d);
        } else {
          drawSmoothM3Canvas(ctx, b.shape, b.r / 84);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    let docReady = document.readyState === 'complete';
    let fontsReady = !document.fonts || !document.fonts.ready;
    if (!docReady) window.addEventListener('load', () => { docReady = true; }, { once: true });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => { fontsReady = true; }).catch(() => { fontsReady = true; });
    }

    const startTime = performance.now();
    const minDurationMs = 1550;
    let lastTime = startTime;
    let progress = 0;
    let rafId = 0;
    let completed = false;
    let exiting = false;

    function cleanupPreloader() {
      if (root.dataset.cleaned) return;
      root.dataset.cleaned = '1';
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resizeCanvas);
      root.remove();
    }

    function triggerCurtainTransition() {
      if (exiting) return;
      exiting = true;
      runCoverThenLift({
        triggerHandwriting: true,
        onCovered: () => {
          cleanupPreloader();
          document.documentElement.classList.remove('bloom-preloader-active');
        },
      });
    }

    function tick(now) {
      const dt = Math.min(0.033, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (!completed) {
        const elapsed = now - startTime;
        const timeRatio = Math.min(1, elapsed / minDurationMs);
        const eased = 1 - Math.pow(1 - timeRatio, 2.0);
        const maxAllowed = docReady && fontsReady ? 100 : elapsed > 1900 ? 100 : 94;
        const target = Math.min(maxAllowed, eased * 100);
        progress += (target - progress) * Math.min(1, dt * 11);
        if (maxAllowed === 100 && timeRatio >= 1 && progress > 98.8) progress = 100;

        const displayPct = Math.min(100, Math.round(progress));
        counterEl.textContent = `${displayPct}%`;

        const desiredSpawns = Math.min(totalShapes, Math.floor((progress / 78) * totalShapes) + 1);
        while (spawned < desiredSpawns) {
          spawnBody(spawned);
          spawned++;
        }

        if (progress >= 100 && spawned >= totalShapes) {
          completed = true;
          counterEl.textContent = '100%';
          setTimeout(triggerCurtainTransition, 260);
        }
      }

      stepPhysics(dt);
      renderShapes();
      rafId = requestAnimationFrame(tick);
    }

    rafId = requestAnimationFrame(tick);
    return true;
  }

  // ---------- Dynamic Google Material You / M3 Expressive Morphing Hero Shapes ----------
  let heroShapeScrollY = null;
  let heroShapesReveal = null;

  function initHeroShapes() {
    const container = document.getElementById('heroShapes');
    if (!container) return;

    const SVG_NS = 'http://www.w3.org/2000/svg';
    const N_PTS = M3_N_PTS;

    function ptsToSmoothPath(coords) {
      const n = coords.length >> 1;
      let d = '';
      for (let i = 0; i < n; i++) {
        const i0 = ((i - 1 + n) % n) * 2;
        const i1 = i * 2;
        const i2 = ((i + 1) % n) * 2;
        const i3 = ((i + 2) % n) * 2;
        const x1 = coords[i1], y1 = coords[i1 + 1];
        const x2 = coords[i2], y2 = coords[i2 + 1];
        const cp1x = x1 + (x2 - coords[i0]) / 6;
        const cp1y = y1 + (y2 - coords[i0 + 1]) / 6;
        const cp2x = x2 - (coords[i3] - x1) / 6;
        const cp2y = y2 - (coords[i3 + 1] - y1) / 6;
        if (i === 0) d += `M${x1.toFixed(1)},${y1.toFixed(1)}`;
        d += `C${cp1x.toFixed(1)},${cp1y.toFixed(1)},${cp2x.toFixed(1)},${cp2y.toFixed(1)},${x2.toFixed(1)},${y2.toFixed(1)}`;
      }
      return d + 'Z';
    }

    function lerpShapePath(fromPts, toPts, t, outBuf) {
      for (let i = 0; i < fromPts.length; i++) {
        outBuf[i] = fromPts[i] + (toPts[i] - fromPts[i]) * t;
      }
      return ptsToSmoothPath(outBuf);
    }

    // Authentic Material 3 Expressive underdamped spatial spring (zeta ~ 0.64 -> subtle organic overshoot & settle)
    function m3SpatialSpring(u) {
      if (u <= 0) return 0;
      if (u >= 1) return 1;
      const zeta = 0.64;
      const omega = 9.2;
      const wd = omega * Math.sqrt(1 - zeta * zeta);
      const decay = Math.exp(-zeta * omega * u);
      const val = 1 - decay * (Math.cos(wd * u) + (zeta / Math.sqrt(1 - zeta * zeta)) * Math.sin(wd * u));
      // Smoothly clamp tail onto exact 1.0 over last 12% so zero jump at step boundary
      const tail = u > 0.88 ? (u - 0.88) / 0.12 : 0;
      return val * (1 - tail) + tail;
    }

    const svgEl = (tag, attrs) => {
      const el = document.createElementNS(SVG_NS, tag);
      for (const k in attrs) el.setAttribute(k, attrs[k]);
      return el;
    };

    const slots = [];
    const morphNodes = [];
    const buf = new Float32Array(N_PTS * 2);

    function addM3Shape(slotClass, cfg) {
      const slot = document.createElement('div');
      slot.className = `hero-shape-slot ${slotClass}`;
      const shape = document.createElement('div');
      shape.className = 'hero-shape';
      shape.style.setProperty('--hs-delay', `${cfg.delay || 0}ms`);
      shape.style.setProperty('--hs-anim', cfg.anim || 'hero-float-a');
      shape.style.setProperty('--hs-dur', `${cfg.dur || 18}s`);
      shape.style.setProperty('--hs-phase', `${cfg.phase || 0}s`);
      shape.style.setProperty('--hs-op', String(cfg.op ?? 0.56));
      shape.style.setProperty('--hs-op-dark', String(cfg.opDark ?? 0.48));

      const fl = document.createElement('div');
      fl.className = 'hero-shape-float';
      const svg = svgEl('svg', { viewBox: '0 0 200 200' });
      const pathEl = svgEl('path', {
        d: ptsToSmoothPath(cfg.seq[0]),
        fill: cfg.fill,
      });
      svg.appendChild(pathEl);
      fl.appendChild(svg);
      shape.appendChild(fl);
      slot.appendChild(shape);
      container.appendChild(slot);

      morphNodes.push({
        el: pathEl,
        seq: cfg.seq,
        stepMs: cfg.stepMs || 4200,
        phaseMs: cfg.phaseMs || 0,
        rotStepDeg: cfg.rotStepDeg ?? 60,
        dwellRatio: cfg.dwellRatio ?? 0.46,
      });

      slots.push({
        slot,
        shape,
        scrollFactor: cfg.scrollFactor || 0,
        mouseFactor: cfg.mouseFactor || 0,
        mx: 0,
        my: 0,
        sy: 0,
      });
    }

    // 4 well-spaced, scale-varied, non-overlapping Google M3 Expressive shapes with natural edge bleeds
    addM3Shape('slot-tl', {
      delay: 70, anim: 'hero-float-a', dur: 19, phase: -2,
      op: 0.52, opDark: 0.44, scrollFactor: 0.08, mouseFactor: 10,
      fill: 'var(--m3-fill-primary)',
      seq: [M3_SHAPES.clover4, M3_SHAPES.cookie6, M3_SHAPES.squircle, M3_SHAPES.softBurst, M3_SHAPES.arch5],
      stepMs: 4400, phaseMs: 0, rotStepDeg: 45, dwellRatio: 0.44,
    });

    addM3Shape('slot-tr', {
      delay: 160, anim: 'hero-float-b', dur: 17, phase: -6,
      op: 0.6, opDark: 0.52, scrollFactor: -0.06, mouseFactor: -8,
      fill: 'var(--m3-fill-tertiary)',
      seq: [M3_SHAPES.verySunny, M3_SHAPES.pill, M3_SHAPES.diamond, M3_SHAPES.clover4, M3_SHAPES.cookie9],
      stepMs: 3900, phaseMs: 1400, rotStepDeg: -60, dwellRatio: 0.42,
    });

    addM3Shape('slot-br', {
      delay: 220, anim: 'hero-float-b', dur: 22, phase: -10,
      op: 0.5, opDark: 0.44, scrollFactor: -0.09, mouseFactor: 12,
      fill: 'var(--m3-fill-secondary)',
      seq: [M3_SHAPES.cookie9, M3_SHAPES.clover4, M3_SHAPES.verySunny, M3_SHAPES.squircle, M3_SHAPES.softBurst],
      stepMs: 4800, phaseMs: 2500, rotStepDeg: 40, dwellRatio: 0.48,
    });

    addM3Shape('slot-bl', {
      delay: 280, anim: 'hero-float-a', dur: 15, phase: -4,
      op: 0.64, opDark: 0.56, scrollFactor: 0.065, mouseFactor: -7,
      fill: 'var(--m3-fill-primary)',
      seq: [M3_SHAPES.pill, M3_SHAPES.arch5, M3_SHAPES.clover4, M3_SHAPES.diamond, M3_SHAPES.cookie6],
      stepMs: 3600, phaseMs: 800, rotStepDeg: 72, dwellRatio: 0.4,
    });

    function applySlotTransforms() {
      for (let i = 0; i < slots.length; i++) {
        const s = slots[i];
        s.slot.style.transform = `translate3d(${s.mx.toFixed(1)}px, ${(s.sy + s.my).toFixed(1)}px, 0)`;
      }
    }

    heroShapeScrollY = (sy) => {
      for (let i = 0; i < slots.length; i++) {
        slots[i].sy = sy * slots[i].scrollFactor;
      }
      applySlotTransforms();
    };

    heroShapesReveal = () => {
      for (let i = 0; i < slots.length; i++) slots[i].shape.classList.add('is-in');
    };

    if (reduced()) {
      heroShapesReveal();
      return;
    }

    if (!ptHoldingReveal) {
      requestAnimationFrame(() => heroShapesReveal());
    }

    const heroSec = container.closest('.hero-editorial, .track-stage') || container.parentElement;
    let heroVisible = true;
    let targetNx = 0, targetNy = 0, curNx = 0, curNy = 0;
    let rafId = 0, wakeTimer = 0, lastTickTime = 0;

    if (finePointer() && heroSec) {
      heroSec.addEventListener('pointermove', (e) => {
        const w = heroSec.clientWidth || window.innerWidth || 1280;
        const h = heroSec.clientHeight || window.innerHeight || 720;
        targetNx = (e.clientX / w - 0.5) * 2;
        targetNy = (e.clientY / h - 0.5) * 2;
        wakeHeroShapes();
      }, { passive: true });
      heroSec.addEventListener('pointerleave', () => {
        targetNx = 0;
        targetNy = 0;
        wakeHeroShapes();
      });
    }

    function morphTick(now) {
      rafId = 0;
      if (!heroVisible || document.hidden) { lastTickTime = 0; return; }
      const dt = Math.min(50, Math.max(4, now - (lastTickTime || now - 16.7)));
      lastTickTime = now;

      let anyMorphing = false;
      let nextMorphMs = Infinity;

      // M3 Expressive stepped morph + damped spatial spring rotation + elastic scale pulse
      for (let i = 0; i < morphNodes.length; i++) {
        const m = morphNodes[i];
        const count = m.seq.length;
        const total = now + m.phaseMs;
        const stepIdx = Math.floor(total / m.stepMs);
        const idx = stepIdx % count;
        const nextIdx = (stepIdx + 1) % count;
        const frac = (total - stepIdx * m.stepMs) / m.stepMs;

        if (frac < m.dwellRatio) {
          if (m.settledStep !== stepIdx) {
            m.settledStep = stepIdx;
            m.el.setAttribute('d', ptsToSmoothPath(m.seq[idx]));
            const rot = stepIdx * m.rotStepDeg;
            m.el.style.transform = `rotate(${rot.toFixed(2)}deg) scale(1)`;
          }
          const msToMove = (m.dwellRatio - frac) * m.stepMs;
          if (msToMove < nextMorphMs) nextMorphMs = msToMove;
        } else {
          anyMorphing = true;
          m.settledStep = -1;
          const moveU = (frac - m.dwellRatio) / (1 - m.dwellRatio);
          const springP = m3SpatialSpring(moveU);
          const dPath = lerpShapePath(m.seq[idx], m.seq[nextIdx], springP, buf);
          m.el.setAttribute('d', dPath);

          const baseAngle = stepIdx * m.rotStepDeg;
          const rot = baseAngle + m.rotStepDeg * springP;
          const pulse = 1 + 0.055 * Math.sin(Math.PI * moveU);
          m.el.style.transform = `rotate(${rot.toFixed(2)}deg) scale(${pulse.toFixed(4)})`;
        }
      }

      const dxN = targetNx - curNx;
      const dyN = targetNy - curNy;
      const mouseMoving = Math.abs(dxN) + Math.abs(dyN) > 0.002;
      if (mouseMoving) {
        const kMouse = 1 - Math.pow(1 - 0.065, dt / 16.67);
        curNx += dxN * kMouse;
        curNy += dyN * kMouse;
        for (let i = 0; i < slots.length; i++) {
          const s = slots[i];
          s.mx = curNx * s.mouseFactor;
          s.my = curNy * s.mouseFactor * 0.75;
        }
        applySlotTransforms();
      } else if (curNx !== targetNx || curNy !== targetNy) {
        curNx = targetNx;
        curNy = targetNy;
        for (let i = 0; i < slots.length; i++) {
          const s = slots[i];
          s.mx = curNx * s.mouseFactor;
          s.my = curNy * s.mouseFactor * 0.75;
        }
        applySlotTransforms();
      }

      if (anyMorphing || mouseMoving) {
        rafId = requestAnimationFrame(morphTick);
      } else {
        lastTickTime = 0;
        if (Number.isFinite(nextMorphMs)) {
          clearTimeout(wakeTimer);
          wakeTimer = setTimeout(wakeHeroShapes, Math.max(16, Math.min(2000, Math.round(nextMorphMs))));
        }
      }
    }

    function wakeHeroShapes() {
      clearTimeout(wakeTimer);
      wakeTimer = 0;
      if (!rafId && heroVisible && !document.hidden) rafId = requestAnimationFrame(morphTick);
    }

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) wakeHeroShapes();
    });

    if ('IntersectionObserver' in window && heroSec) {
      new IntersectionObserver((entries) => {
        heroVisible = entries[0].isIntersecting;
        if (heroVisible) wakeHeroShapes();
      }, { rootMargin: '120px 0px' }).observe(heroSec);
    }
    wakeHeroShapes();
  }

  function clearTransitionListeners() {
    if (ptPanel && ptCoverListener) ptPanel.removeEventListener('animationend', ptCoverListener);
    if (ptPanel && ptLiftListener) ptPanel.removeEventListener('animationend', ptLiftListener);
    ptCoverListener = null;
    ptLiftListener = null;
  }

  function finishLift() {
    clearTimeout(ptLiftTimer);
    ptLiftTimer = 0;
    clearTransitionListeners();
    document.body.classList.remove('is-transitioning');
    document.documentElement.classList.add('pt-entered');
    document.documentElement.classList.remove('pt-entering', 'pt-lifting', 'pt-leaving');
    if (ptLayer) ptLayer.classList.remove('is-covering', 'is-covered', 'is-lifting');
    flushDeferredReveals();
    if (lenis && !reduced()) {
      lenis.start();
      if (wakeLenisRaf) wakeLenisRaf();
    }
    alignHash({ immediate: true });
  }

  function runCoverThenLift(opts = {}) {
    const { triggerHandwriting = false, onCovered } = opts;
    if (reduced()) {
      if (onCovered) onCovered();
      finishLift();
      return;
    }

    const layer = ensureTransitionLayer();
    clearTimeout(ptCoverTimer);
    clearTimeout(ptLiftTimer);
    clearTimeout(ptRevealTimer);
    clearTransitionListeners();

    document.body.classList.add('is-transitioning');
    if (lenis) lenis.stop();
    layer.classList.remove('is-covered', 'is-lifting', 'is-covering');

    let covered = false;
    const handleCovered = () => {
      if (covered) return;
      covered = true;
      clearTimeout(ptCoverTimer);
      clearTransitionListeners();
      if (onCovered) onCovered();
      startLift(triggerHandwriting);
    };

    requestAnimationFrame(() => {
      layer.classList.add('is-covering');
    });

    const coverMs = Math.max(0, readCssMs('--page-cover-duration', 780));
    ptCoverListener = (ev) => {
      if (ev.target !== ptPanel || ev.animationName !== 'page-panel-cover') return;
      handleCovered();
    };
    if (ptPanel) ptPanel.addEventListener('animationend', ptCoverListener);
    ptCoverTimer = setTimeout(handleCovered, coverMs + 220);
  }

  function isBackForwardNav() {
    try {
      const entries = window.performance?.getEntriesByType?.('navigation');
      return !!(entries && entries[0] && entries[0].type === 'back_forward');
    } catch (_) {
      return false;
    }
  }

  function startLift(triggerHandwriting) {
    const layer = ensureTransitionLayer();
    clearTimeout(ptCoverTimer);
    clearTimeout(ptLiftTimer);
    clearTimeout(ptRevealTimer);
    clearTransitionListeners();

    requestAnimationFrame(() => {
      document.documentElement.classList.remove('pt-entering');
      if (!document.documentElement.classList.contains('pt-entered')) {
        document.documentElement.classList.add('pt-lifting');
      }
      layer.classList.remove('is-covering', 'is-covered');
      layer.classList.add('is-lifting');

      const liftMs = Math.max(0, readCssMs('--page-lift-duration', 840));
      const revealAt = Math.min(300, Math.round(liftMs * 0.36));

      ptRevealTimer = setTimeout(() => {
        flushDeferredReveals();
        if (triggerHandwriting) initFeelingHandwriting();
      }, revealAt);

      ptLiftListener = (ev) => {
        if (ev.target !== ptPanel || ev.animationName !== 'page-panel-lift') return;
        finishLift();
      };
      if (ptPanel) ptPanel.addEventListener('animationend', ptLiftListener);
      ptLiftTimer = setTimeout(finishLift, liftMs + 80);
    });
  }

  function initPageTransition() {
    let entered = document.documentElement.classList.contains('pt-entering');
    let rawPt = null;
    try {
      rawPt = sessionStorage.getItem('bloom.pt');
      if (rawPt) sessionStorage.removeItem('bloom.pt');
    } catch (_) {}

    if (window.__bloomPtFailsafe) {
      clearTimeout(window.__bloomPtFailsafe);
      window.__bloomPtFailsafe = 0;
    }

    if (!entered && rawPt && !reduced()) {
      try {
        const ptData = JSON.parse(rawPt);
        if (ptData && Date.now() - Number(ptData.at || 0) < 3000) entered = true;
      } catch (_) {}
    }

    if (!entered || reduced()) {
      document.documentElement.classList.remove('pt-entering', 'pt-lifting', 'pt-leaving');
      ensureTransitionLayer();
      return false;
    }

    const layer = ensureTransitionLayer();
    layer.classList.remove('is-covering', 'is-lifting');
    layer.classList.add('is-covered');
    document.body.classList.add('is-transitioning');
    ptHoldingReveal = true;
    return true;
  }

  function navigateTo(targetHref) {
    if (!targetHref) return;
    let dest;
    try { dest = new URL(targetHref, window.location.href); } catch (_) { window.location.href = targetHref; return; }

    if (reduced() || ptNavigating) {
      if (!ptNavigating) window.location.href = dest.href;
      return;
    }

    ptNavigating = true;
    clearTimeout(ptCoverTimer);
    clearTimeout(ptLiftTimer);
    clearTimeout(ptRevealTimer);
    clearTransitionListeners();
    document.documentElement.classList.remove('pt-entering', 'pt-lifting', 'pt-entered');
    document.documentElement.classList.add('pt-leaving');

    if (lenis) lenis.stop();
    document.body.classList.add('is-transitioning');

    const layer = ensureTransitionLayer();
    layer.classList.remove('is-covered', 'is-lifting', 'is-covering');

    let committed = false;
    const commit = () => {
      if (committed) return;
      committed = true;
      clearTimeout(ptCoverTimer);
      clearTransitionListeners();
      layer.classList.add('is-covered');
      layer.classList.remove('is-covering');
      try {
        sessionStorage.setItem('bloom.pt', JSON.stringify({ at: Date.now(), to: dest.pathname }));
      } catch (_) {}
      requestAnimationFrame(() => {
        setTimeout(() => { window.location.href = dest.href; }, 50);
      });
    };

    const coverMs = Math.max(0, readCssMs('--page-cover-duration', 780));
    ptCoverListener = (ev) => {
      if (ev.target !== ptPanel || ev.animationName !== 'page-panel-cover') return;
      commit();
    };
    if (ptPanel) ptPanel.addEventListener('animationend', ptCoverListener);

    requestAnimationFrame(() => {
      if (committed) return;
      layer.classList.add('is-covering');
      ptCoverTimer = setTimeout(commit, coverMs + 220);
    });
  }

  let ptSetupDone = false;
  function setupPageTransitions() {
    if (ptSetupDone) return;
    ptSetupDone = true;
    ensureTransitionLayer();
    document.addEventListener('click', (e) => {
      if (e.defaultPrevented) return;
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest('a[href]');
      if (!a) return;
      const raw = (a.getAttribute('href') || '').trim();
      if (!raw || raw.startsWith('#') || raw.startsWith('javascript:')) return;
      if (a.hasAttribute('download') || a.getAttribute('data-no-transition') !== null) return;
      const targetAttr = (a.getAttribute('target') || '').trim().toLowerCase();
      if (targetAttr && targetAttr !== '_self') return;

      let dest;
      try { dest = new URL(a.href, window.location.href); } catch (_) { return; }
      if (!['http:', 'https:', 'file:'].includes(dest.protocol)) return;
      if (dest.protocol !== window.location.protocol) return;
      if (dest.protocol !== 'file:' && dest.host !== window.location.host) return;
      if (normalizePath(dest.pathname) === normalizePath(window.location.pathname) && dest.search === window.location.search && dest.hash) return;

      if (reduced()) return;
      e.preventDefault();
      navigateTo(dest.href);
    });

    window.addEventListener('pageshow', (ev) => {
      ptNavigating = false;
      clearTimeout(ptCoverTimer);
      clearTransitionListeners();
      if (!ev.persisted) return;

      document.body.classList.remove('is-transitioning');
      document.documentElement.classList.add('pt-entered');
      document.documentElement.classList.remove('pt-entering', 'pt-lifting', 'pt-leaving');
      const layer = ensureTransitionLayer();
      layer.classList.remove('is-covering', 'is-covered', 'is-lifting');

      if (!reduced()) {
        runCoverThenLift({ triggerHandwriting: false });
      } else {
        if (lenis && !reduced()) {
          lenis.start();
          if (wakeLenisRaf) wakeLenisRaf();
        }
        flushDeferredReveals();
      }
    });
  }

  async function init() {
    const ptEntering = initPageTransition();
    const backForward = !ptEntering && isBackForwardNav();
    const preloaderActive = !ptEntering && !backForward && initOpeningPreloader();
    if (ptEntering || backForward) document.documentElement.classList.remove('bloom-preloader-active');
    setupAnchorLinks();
    setupPageTransitions();
    if (ptEntering) {
      const waitReady = [];
      if (B.db && B.db.ready) waitReady.push(B.db.ready.catch(() => {}));
      if (document.fonts && document.fonts.ready) waitReady.push(document.fonts.ready.catch(() => {}));
      if (waitReady.length) {
        await Promise.race([Promise.all(waitReady), new Promise((r) => setTimeout(r, 520))]);
      }
      requestAnimationFrame(() => startLift(true));
    } else if (backForward) {
      runCoverThenLift({ triggerHandwriting: true });
    }
    initHeroShapes();
    initScrollProgress();
    initScrollDrivenPaths();
    if (!ptEntering && !preloaderActive && !backForward) initFeelingHandwriting();
    initTextMaskReveals();
    initMarquee();
    initInteractiveCursor();
    document.addEventListener('bloom:langchange', () => requestAnimationFrame(() => {
      initFeelingHandwriting();
      rebuildTextMasks(true);
    }));
    document.addEventListener('bloom:home-rendered', () => {
      alignHash({ immediate: true });
    });
    updateScrollEffects(window.scrollY, document.documentElement.scrollHeight - window.innerHeight, true);

    const pageName = document.body?.dataset?.page || '';
    const needsSmoothScroll = ['home', 'shop', 'track', 'account', 'admin', 'product', 'cart', 'checkout', 'orders', 'wishlist'].includes(pageName) || document.documentElement.scrollHeight > window.innerHeight + 40;
    const LenisClass = needsSmoothScroll && !reduced() ? await loadLenis() : null;
    if (LenisClass && !reduced()) {
      lenis = new LenisClass({
        lerp: 0.075,
        smoothWheel: true,
        wheelMultiplier: 0.98,
        touchMultiplier: 1.15,
        prevent: (node) => !!node.closest?.('.scrim, .dialog, .drawer, .search-view, .menu'),
      });
      if (document.body.classList.contains('is-transitioning') || document.querySelector('.bloom-preloader')) {
        lenis.stop();
      }

      lenis.on('scroll', (e) => {
        velocity = e.velocity || 0;
        updateScrollEffects(e.scroll, e.limit);
        B.ui?.syncAppBar?.(e.scroll);
      });

      let lenisRafId = 0;
      let lenisKeepUntil = 0;
      function lenisTick(time) {
        lenisRafId = 0;
        lenis.raf(time);
        velocity *= 0.92;
        const remaining = Math.abs((lenis.targetScroll ?? 0) - (lenis.animatedScroll ?? 0));
        if (lenis.isScrolling || Math.abs(lenis.velocity || 0) > 0.008 || remaining > 0.25 || time < lenisKeepUntil) {
          lenisRafId = requestAnimationFrame(lenisTick);
        }
      }
      wakeLenisRaf = () => {
        lenisKeepUntil = performance.now() + 1400;
        if (!lenisRafId) lenisRafId = requestAnimationFrame(lenisTick);
      };
      ['wheel', 'touchstart', 'touchmove', 'keydown', 'pointerdown', 'scroll'].forEach((ev) => {
        window.addEventListener(ev, wakeLenisRaf, { passive: true });
      });
      if (window.location.hash) alignHash({ immediate: true });
      wakeLenisRaf();
    } else {
      window.addEventListener('scroll', () => {
        const limit = document.documentElement.scrollHeight - window.innerHeight;
        updateScrollEffects(window.scrollY, limit);
      }, { passive: true });
      if (window.location.hash) alignHash({ immediate: true });
    }
  }

  B.motion = {
    stop: () => lenis && lenis.stop(),
    start: () => lenis && lenis.start(),
    resize: () => lenis && lenis.resize && lenis.resize(),
    scrollTo: (target, opts) => {
      if (lenis) {
        lenis.scrollTo(target, opts);
        if (wakeLenisRaf) wakeLenisRaf();
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    alignHash,
    instance: () => lenis,
    navigateTo,
  };

  if (document.body) {
    setupPageTransitions();
    if (window.__bloomPendingNav) {
      const pendingNav = window.__bloomPendingNav;
      window.__bloomPendingNav = '';
      clearTimeout(window.__bloomPendingNavTimer);
      navigateTo(pendingNav);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window.Bloom);

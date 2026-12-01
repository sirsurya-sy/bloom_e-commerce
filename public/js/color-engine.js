/**
 * BLOOM — Material You Dynamic Color Engine
 * Menghasilkan palet tonal M3 (primary, secondary, tertiary, neutral, error)
 * dari satu seed color, untuk mode terang & gelap.
 * Dimuat di <head> agar tema tersimpan langsung diterapkan (tanpa kedipan).
 */
(function (global) {
  const DEFAULT_SEED = '#A8546B';

  function hexToRgb(hex) {
    let c = String(hex || DEFAULT_SEED).replace('#', '');
    if (c.length === 3) c = c.split('').map((x) => x + x).join('');
    const n = parseInt(c, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0, s = 0;
    const l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h /= 6;
    }
    return { h: h * 360, s: s * 100, l: l * 100 };
  }

  function hsl(h, s, l) {
    h = ((h % 360) + 360) % 360;
    s = Math.max(0, Math.min(100, s)) / 100;
    l = Math.max(0, Math.min(100, l)) / 100;
    const k = (n) => (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    const hex = (x) => Math.round(x * 255).toString(16).padStart(2, '0');
    return `#${hex(f(0))}${hex(f(8))}${hex(f(4))}`.toUpperCase();
  }

  function generate(seedHex, mode) {
    const { r, g, b } = hexToRgb(seedHex);
    const { h, s } = rgbToHsl(r, g, b);
    const p = Math.max(38, Math.min(78, s));
    const sec = Math.max(14, Math.min(30, p * 0.38));
    const tH = h + 50;
    const ter = Math.max(28, Math.min(56, p * 0.7));
    const n = Math.max(8, Math.min(16, p * 0.2));
    const nv = n + 6;

    if (mode === 'dark') {
      return {
        primary: hsl(h, p, 80), onPrimary: hsl(h, p, 20),
        primaryContainer: hsl(h, p * 0.8, 30), onPrimaryContainer: hsl(h, p, 91),
        secondary: hsl(h, sec, 80), onSecondary: hsl(h, sec, 20),
        secondaryContainer: hsl(h, sec, 30), onSecondaryContainer: hsl(h, sec, 90),
        tertiary: hsl(tH, ter, 78), onTertiary: hsl(tH, ter, 20),
        tertiaryContainer: hsl(tH, ter * 0.8, 30), onTertiaryContainer: hsl(tH, ter, 90),
        error: '#FFB4AB', onError: '#690005', errorContainer: '#93000A', onErrorContainer: '#FFDAD6',
        success: '#98D5A6', successContainer: '#14512D', onSuccessContainer: '#B4F1C0',
        surface: hsl(h, n, 7), surfaceDim: hsl(h, n, 7), surfaceBright: hsl(h, n, 24),
        onSurface: hsl(h, n, 90), onSurfaceVariant: hsl(h, nv, 80),
        surfaceContainerLowest: hsl(h, n, 4), surfaceContainerLow: hsl(h, n, 10),
        surfaceContainer: hsl(h, n, 12), surfaceContainerHigh: hsl(h, n, 16),
        surfaceContainerHighest: hsl(h, n, 21),
        outline: hsl(h, nv, 60), outlineVariant: hsl(h, nv, 30),
        inverseSurface: hsl(h, n, 90), inverseOnSurface: hsl(h, n, 20), inversePrimary: hsl(h, p, 40),
      };
    }
    return {
      primary: hsl(h, p, 40), onPrimary: '#FFFFFF',
      primaryContainer: hsl(h, Math.min(100, p + 25), 91), onPrimaryContainer: hsl(h, p, 13),
      secondary: hsl(h, sec, 40), onSecondary: '#FFFFFF',
      secondaryContainer: hsl(h, sec + 30, 91), onSecondaryContainer: hsl(h, sec, 14),
      tertiary: hsl(tH, ter, 36), onTertiary: '#FFFFFF',
      tertiaryContainer: hsl(tH, Math.min(100, ter + 30), 88), onTertiaryContainer: hsl(tH, ter, 12),
      error: '#BA1A1A', onError: '#FFFFFF', errorContainer: '#FFDAD6', onErrorContainer: '#410002',
      success: '#2E6B43', successContainer: '#B4F1C0', onSuccessContainer: '#00210C',
      surface: hsl(h, n + 30, 98.5), surfaceDim: hsl(h, n, 86), surfaceBright: hsl(h, n + 30, 98.5),
      onSurface: hsl(h, n, 11), onSurfaceVariant: hsl(h, nv, 30),
      surfaceContainerLowest: '#FFFFFF', surfaceContainerLow: hsl(h, n + 30, 96.5),
      surfaceContainer: hsl(h, n + 24, 94.5), surfaceContainerHigh: hsl(h, n + 18, 92.5),
      surfaceContainerHighest: hsl(h, n + 14, 90),
      outline: hsl(h, nv, 50), outlineVariant: hsl(h, nv, 80),
      inverseSurface: hsl(h, n, 20), inverseOnSurface: hsl(h, n + 20, 95), inversePrimary: hsl(h, p, 82),
    };
  }

  const kebab = (k) => k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());

  function apply(seedHex, mode) {
    const root = document.documentElement;
    const palette = generate(seedHex, mode);
    root.setAttribute('data-theme', mode);
    Object.entries(palette).forEach(([k, v]) => root.style.setProperty(`--md-sys-color-${kebab(k)}`, v));
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', palette.surface);
    return palette;
  }

  function readPrefs() {
    try { return JSON.parse(localStorage.getItem('bloom.prefs')) || {}; } catch (e) { return {}; }
  }

  function resolveMode(m) {
    if (m === 'dark' || m === 'light') return m;
    if (m === 'system') {
      return global.matchMedia && global.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return 'light';
  }

  // Apply stored theme immediately (script is loaded in <head>)
  const prefs = readPrefs();
  apply(prefs.seed || DEFAULT_SEED, resolveMode(prefs.mode));
  document.documentElement.lang = prefs.lang || 'id';

  // Hold Agrumea-style curtain over viewport before first paint when arriving from an internal link,
  // or hold preloader state on fresh home page visits (skip preloader/flash on back_forward).
  try {
    const navEntries = global.performance && global.performance.getEntriesByType
      ? global.performance.getEntriesByType('navigation')
      : [];
    const navType = navEntries && navEntries[0] ? navEntries[0].type : '';
    const isBackForward = navType === 'back_forward';

    const rawPt = global.sessionStorage && global.sessionStorage.getItem('bloom.pt');
    const reduced = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let hasPt = false;
    if (rawPt && !reduced && !isBackForward) {
      const ptData = JSON.parse(rawPt);
      if (ptData && Date.now() - Number(ptData.at || 0) < 3000) {
        hasPt = true;
        document.documentElement.classList.add('pt-entering');
        global.__bloomPtFailsafe = setTimeout(() => {
          document.documentElement.classList.remove('pt-entering', 'pt-lifting');
        }, 2400);
      } else {
        global.sessionStorage.removeItem('bloom.pt');
      }
    } else if (isBackForward && global.sessionStorage) {
      global.sessionStorage.removeItem('bloom.pt');
    }

    const path = (global.location && global.location.pathname) || '/';
    const hasHash = Boolean(global.location && global.location.hash && global.location.hash !== '#');
    const isHome = path === '/' || /\/index\.html$/i.test(path);
    if (!hasPt && !hasHash && !isBackForward && !reduced && isHome) {
      document.documentElement.classList.add('bloom-preloader-active');
      global.__bloomPreloaderFailsafe = setTimeout(() => {
        document.documentElement.classList.remove('bloom-preloader-active');
      }, 5000);
    }
  } catch (_) {}

  global.M3ColorEngine = { apply, generate, resolveMode, DEFAULT_SEED, hsl };
})(window);

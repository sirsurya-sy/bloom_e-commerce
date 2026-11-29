/**
 * Material You (M3) Showcase — Interactivity & Animations
 */

document.addEventListener('DOMContentLoaded', () => {
  let currentSeed = '#6750A4';
  let currentMode = 'light';
  const presetSeeds = ['#6750A4', '#006495', '#2E6B4E', '#9C4146', '#8B5000', '#006874'];

  // DOM References
  const topAppBar = document.getElementById('topAppBar');
  const themeModeBtn = document.getElementById('themeModeBtn');
  const themeModeIcon = document.getElementById('themeModeIcon');
  const randomizeThemeBtn = document.getElementById('randomizeThemeBtn');
  const heroQuickRandom = document.getElementById('heroQuickRandom');
  const mobileMenuBtn = document.getElementById('mobileMenuBtn');
  const mobileNav = document.getElementById('mobileNav');

  const seedDots = document.querySelectorAll('.seed-dot');
  const customSeedPicker = document.getElementById('customSeedPicker');
  const hexReadout = document.getElementById('hexReadout');
  const resetSeedBtn = document.getElementById('resetSeedBtn');
  const modeLightBtn = document.getElementById('modeLightBtn');
  const modeDarkBtn = document.getElementById('modeDarkBtn');

  const heroSeedLabel = document.getElementById('heroSeedLabel');
  const swatchPrimaryHex = document.getElementById('swatchPrimaryHex');
  const swatchSecondaryHex = document.getElementById('swatchSecondaryHex');
  const swatchTertiaryHex = document.getElementById('swatchTertiaryHex');

  const snackbar = document.getElementById('snackbar');
  const snackbarText = document.getElementById('snackbarText');
  let snackbarTimer = null;

  function showSnackbar(message) {
    snackbarText.textContent = message;
    snackbar.hidden = false;
    clearTimeout(snackbarTimer);
    snackbarTimer = setTimeout(() => {
      snackbar.hidden = true;
    }, 2600);
  }

  // --------------------------------------------------------------------------
  // 1. Dynamic Theme Engine Binding
  // --------------------------------------------------------------------------
  function updateTheme(seed, mode) {
    currentSeed = seed.toUpperCase();
    currentMode = mode;

    const palette = window.M3ColorEngine.applyM3Theme(currentSeed, currentMode);

    // Sync UI Readouts
    customSeedPicker.value = currentSeed;
    hexReadout.textContent = currentSeed;
    heroSeedLabel.textContent = `Seed: ${currentSeed} • ${currentMode === 'dark' ? 'Dark' : 'Light'}`;
    swatchPrimaryHex.textContent = palette.primary;
    swatchSecondaryHex.textContent = palette.secondary;
    swatchTertiaryHex.textContent = palette.tertiary;

    themeModeIcon.textContent = currentMode === 'dark' ? 'light_mode' : 'dark_mode';

    modeLightBtn.classList.toggle('active', currentMode === 'light');
    modeDarkBtn.classList.toggle('active', currentMode === 'dark');

    seedDots.forEach((dot) => {
      dot.classList.toggle('active', dot.dataset.seed.toUpperCase() === currentSeed);
    });

    // Re-render Token Explorer if active
    renderTokenPanel(activeTokenTier);
  }

  seedDots.forEach((dot) => {
    dot.addEventListener('click', () => {
      updateTheme(dot.dataset.seed, currentMode);
    });
  });

  customSeedPicker.addEventListener('input', (e) => {
    updateTheme(e.target.value, currentMode);
  });

  resetSeedBtn.addEventListener('click', () => {
    updateTheme('#6750A4', 'light');
    showSnackbar('Tema dikembalikan ke default Material Violet');
  });

  themeModeBtn.addEventListener('click', () => {
    updateTheme(currentSeed, currentMode === 'light' ? 'dark' : 'light');
  });

  modeLightBtn.addEventListener('click', () => updateTheme(currentSeed, 'light'));
  modeDarkBtn.addEventListener('click', () => updateTheme(currentSeed, 'dark'));

  function triggerRandomSeed() {
    const others = presetSeeds.filter((s) => s.toUpperCase() !== currentSeed);
    const randomColor = others[Math.floor(Math.random() * others.length)];
    updateTheme(randomColor, currentMode);
    showSnackbar(`Tema diperbarui ke ${randomColor}`);
  }

  randomizeThemeBtn.addEventListener('click', triggerRandomSeed);
  heroQuickRandom.addEventListener('click', triggerRandomSeed);

  // --------------------------------------------------------------------------
  // 2. M3 Ink Ripple Effect
  // --------------------------------------------------------------------------
  document.addEventListener('pointerdown', (e) => {
    const target = e.target.closest('[data-ripple]');
    if (!target) return;

    const rect = target.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 2;
    const x = e.clientX - rect.left - size / 2;
    const y = e.clientY - rect.top - size / 2;

    const wave = document.createElement('span');
    wave.className = 'md-ripple-wave';
    wave.style.width = `${size}px`;
    wave.style.height = `${size}px`;
    wave.style.left = `${x}px`;
    wave.style.top = `${y}px`;

    target.appendChild(wave);
    wave.addEventListener('animationend', () => wave.remove(), { once: true });
  });

  // --------------------------------------------------------------------------
  // 3. Scroll Reveal Observer & Top Bar State
  // --------------------------------------------------------------------------
  const revealItems = document.querySelectorAll('.reveal-item');
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
  );

  revealItems.forEach((el) => observer.observe(el));

  const scrollTopFab = document.getElementById('scrollTopFab');
  window.addEventListener('scroll', () => {
    const y = window.scrollY;
    topAppBar.classList.toggle('scrolled', y > 20);
    scrollTopFab.classList.toggle('visible', y > 420);
  }, { passive: true });

  scrollTopFab.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  // Mobile Menu
  mobileMenuBtn.addEventListener('click', () => {
    const expanded = mobileMenuBtn.getAttribute('aria-expanded') === 'true';
    mobileMenuBtn.setAttribute('aria-expanded', String(!expanded));
    mobileNav.hidden = expanded;
  });

  mobileNav.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => {
      mobileNav.hidden = true;
      mobileMenuBtn.setAttribute('aria-expanded', 'false');
    });
  });

  // --------------------------------------------------------------------------
  // 4. Hero Card Subtle Parallax Tilt
  // --------------------------------------------------------------------------
  const heroTiltCard = document.getElementById('heroTiltCard');
  if (heroTiltCard && window.matchMedia('(pointer: fine)').matches) {
    heroTiltCard.addEventListener('mousemove', (e) => {
      if (document.body.classList.contains('reduce-motion')) return;
      const rect = heroTiltCard.getBoundingClientRect();
      const dx = (e.clientX - rect.left) / rect.width - 0.5;
      const dy = (e.clientY - rect.top) / rect.height - 0.5;
      heroTiltCard.style.transform = `perspective(900px) rotateY(${dx * 6}deg) rotateX(${-dy * 6}deg)`;
    });

    heroTiltCard.addEventListener('mouseleave', () => {
      heroTiltCard.style.transform = 'perspective(900px) rotateY(0deg) rotateX(0deg)';
    });
  }

  // --------------------------------------------------------------------------
  // 5. 3-Tier Design Token Explorer
  // --------------------------------------------------------------------------
  const tokenPanel = document.getElementById('tokenPanel');
  const tierButtons = document.querySelectorAll('.token-explorer .seg-btn');
  let activeTokenTier = 'reference';

  const tokenData = {
    reference: [
      { name: '--md-ref-typeface-brand', desc: 'Font utama untuk judul & display', swatch: 'var(--md-sys-color-primary-container)' },
      { name: '--md-ref-typeface-plain', desc: 'Font antarmuka yang mudah dibaca', swatch: 'var(--md-sys-color-secondary-container)' },
      { name: '--md-ref-palette-primary40', desc: 'Nilai nada dasar Primary 40', swatch: 'var(--md-sys-color-primary)' },
      { name: '--md-ref-palette-primary90', desc: 'Nilai nada terang Primary 90', swatch: 'var(--md-sys-color-primary-container)' },
    ],
    system: [
      { name: '--md-sys-color-primary', desc: 'Warna aksi utama & penekanan UI', swatch: 'var(--md-sys-color-primary)' },
      { name: '--md-sys-color-surface-container', desc: 'Warna permukaan kontainer standar', swatch: 'var(--md-sys-color-surface-container)' },
      { name: '--md-sys-shape-corner-large', desc: 'Kelengkungan sudut kartu & modal', swatch: 'var(--md-sys-color-tertiary-container)' },
      { name: '--md-sys-motion-easing-emphasized', desc: 'Kurva gerak utama M3', swatch: 'var(--md-sys-color-secondary)' },
    ],
    component: [
      { name: '--md-filled-button-container-color', desc: 'Latar tombol Filled', swatch: 'var(--md-filled-button-container-color)' },
      { name: '--md-tonal-button-container-color', desc: 'Latar tombol Tonal', swatch: 'var(--md-tonal-button-container-color)' },
      { name: '--md-card-elevated-container-color', desc: 'Permukaan Elevated Card', swatch: 'var(--md-card-elevated-container-color)' },
      { name: '--md-fab-container-color', desc: 'Warna Floating Action Button', swatch: 'var(--md-fab-container-color)' },
    ],
  };

  function renderTokenPanel(tier) {
    activeTokenTier = tier;
    const items = tokenData[tier] || [];
    tokenPanel.innerHTML = items
      .map(
        (item) => `
      <button class="token-item" type="button" data-copy="${item.name}" data-ripple>
        <div class="token-meta">
          <span class="token-name">${item.name}</span>
          <span class="token-desc">${item.desc}</span>
        </div>
        <span class="token-swatch" style="background: ${item.swatch}"></span>
      </button>
    `
      )
      .join('');
  }

  tierButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      tierButtons.forEach((b) => {
        b.classList.remove('active');
        b.setAttribute('aria-selected', 'false');
      });
      btn.classList.add('active');
      btn.setAttribute('aria-selected', 'true');
      renderTokenPanel(btn.dataset.tier);
    });
  });

  tokenPanel.addEventListener('click', (e) => {
    const item = e.target.closest('.token-item');
    if (!item) return;
    const tokenName = item.dataset.copy;
    navigator.clipboard?.writeText(tokenName).catch(() => {});
    showSnackbar(`Token disalin: ${tokenName}`);
  });

  // --------------------------------------------------------------------------
  // 6. Playground Interactive Controls
  // --------------------------------------------------------------------------
  document.querySelectorAll('[data-toast]').forEach((btn) => {
    btn.addEventListener('click', () => showSnackbar(btn.dataset.toast));
  });

  document.querySelectorAll('.md-chip').forEach((chip) => {
    chip.addEventListener('click', () => chip.classList.toggle('active'));
  });

  const motionToggleSwitch = document.getElementById('motionToggleSwitch');
  motionToggleSwitch.addEventListener('change', (e) => {
    document.body.classList.toggle('reduce-motion', !e.target.checked);
    showSnackbar(e.target.checked ? 'Animasi ekspresif diaktifkan' : 'Mode hemat gerak diaktifkan');
  });

  const shapeSlider = document.getElementById('shapeSlider');
  const radiusReadout = document.getElementById('radiusReadout');
  const shapePreviewBox = document.getElementById('shapePreviewBox');

  shapeSlider.addEventListener('input', (e) => {
    const val = `${e.target.value}px`;
    radiusReadout.textContent = val;
    document.documentElement.style.setProperty('--md-sys-shape-corner-large', val);
    shapePreviewBox.style.borderRadius = val;
  });

  // Dialog Modal
  const openDialogBtn = document.getElementById('openDialogBtn');
  const closeDialogBtn = document.getElementById('closeDialogBtn');
  const confirmDialogBtn = document.getElementById('confirmDialogBtn');
  const demoDialogScrim = document.getElementById('demoDialogScrim');
  const demoNameInput = document.getElementById('demoNameInput');
  const dialogTitle = document.getElementById('dialogTitle');

  function openDialog() {
    const customName = demoNameInput.value.trim();
    dialogTitle.textContent = customName
      ? `Proyek: ${customName}`
      : 'Halo dari Material 3!';
    demoDialogScrim.hidden = false;
    demoDialogScrim.setAttribute('aria-hidden', 'false');
  }

  function closeDialog() {
    demoDialogScrim.hidden = true;
    demoDialogScrim.setAttribute('aria-hidden', 'true');
  }

  openDialogBtn.addEventListener('click', openDialog);
  closeDialogBtn.addEventListener('click', closeDialog);
  confirmDialogBtn.addEventListener('click', () => {
    closeDialog();
    showSnackbar('Dialog dikonfirmasi!');
  });
  demoDialogScrim.addEventListener('click', (e) => {
    if (e.target === demoDialogScrim) closeDialog();
  });

  // Motion Comparison Stage
  const playMotionBtn = document.getElementById('playMotionBtn');
  const motionStage = document.querySelector('.motion-stage');
  playMotionBtn.addEventListener('click', () => {
    motionStage.classList.toggle('is-animated');
  });

  // Initialize Theme on Load
  updateTheme(currentSeed, currentMode);
});

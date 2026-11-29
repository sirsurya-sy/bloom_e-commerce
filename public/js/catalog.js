/**
 * BLOOM — Catalog page
 */
(function (B) {
  const { db, ui, t, i18n } = B;
  const pick = i18n.pick;

  i18n.add({
    id: {
      'cat.title': 'Katalog Bunga',
      'cat.sort': 'Urutkan',
      'cat.sortPopular': 'Terlaris',
      'cat.sortNewest': 'Terbaru',
      'cat.sortLow': 'Harga Terendah',
      'cat.sortHigh': 'Harga Tertinggi',
      'cat.showing': 'Menampilkan {n} rangkaian',
      'cat.emptyTitle': 'Tidak ada rangkaian yang cocok',
      'cat.emptyText': 'Coba ubah filter perasaan, jenis rangkaian, atau kata kunci pencarian.',
      'cat.resetFilter': 'Reset Filter',
    },
    en: {
      'cat.title': 'Flower Catalog',
      'cat.sort': 'Sort by',
      'cat.sortPopular': 'Bestselling',
      'cat.sortNewest': 'Newest',
      'cat.sortLow': 'Lowest Price',
      'cat.sortHigh': 'Highest Price',
      'cat.showing': 'Showing {n} arrangements',
      'cat.emptyTitle': 'No matching arrangements',
      'cat.emptyText': 'Try changing the feeling filter, arrangement type, or search query.',
      'cat.resetFilter': 'Reset Filters',
    },
  });

  let state = {
    feeling: ui.param('feeling') || 'all',
    type: ui.param('type') || 'all',
    sort: ui.param('sort') || 'popular',
    q: ui.param('q') || '',
  };

  function renderChips() {
    const fWrap = document.getElementById('feelingChips');
    fWrap.innerHTML = ['all', ...db.FEELINGS].map((f) => `
      <button type="button" class="chip ${state.feeling === f ? 'selected' : ''}" data-feeling="${f}" data-ripple>
        <span class="material-symbols-rounded chip-check">check</span>
        <span>${ui.esc(t('feeling.' + f))}</span>
      </button>`).join('');

    const tWrap = document.getElementById('typeChips');
    tWrap.innerHTML = ['all', ...db.TYPES].map((tp) => `
      <button type="button" class="chip ${state.type === tp ? 'selected' : ''}" data-type="${tp}" data-ripple>
        <span class="material-symbols-rounded chip-check">check</span>
        <span>${tp === 'all' ? ui.esc(t('feeling.all')) : ui.esc(t('type.' + tp))}</span>
      </button>`).join('');
  }

  function renderGrid() {
    let list = state.q ? db.products.search(state.q) : db.products.all();
    if (state.feeling !== 'all') list = list.filter((p) => p.feeling === state.feeling);
    if (state.type !== 'all') list = list.filter((p) => p.type === state.type);

    if (state.sort === 'popular') list.sort((a, b) => (b.sold || 0) - (a.sold || 0));
    else if (state.sort === 'newest') list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    else if (state.sort === 'price_asc') list.sort((a, b) => a.price - b.price);
    else if (state.sort === 'price_desc') list.sort((a, b) => b.price - a.price);

    document.getElementById('catCount').textContent = t('cat.showing', { n: list.length });
    const grid = document.getElementById('catGrid');
    const emptyEl = document.getElementById('catEmpty');

    if (!list.length) {
      grid.innerHTML = '';
      emptyEl.hidden = false;
      emptyEl.innerHTML = ui.empty({
        icon: 'search_off',
        title: t('cat.emptyTitle'),
        text: t('cat.emptyText'),
        cta: { href: 'catalog.html', label: t('cat.resetFilter'), icon: 'restart_alt' },
      });
      return;
    }
    emptyEl.hidden = true;
    grid.innerHTML = list.map((p, i) => ui.productCard(p, { i })).join('');
  }

  async function init() {
    await db.ready;
    const searchInput = document.getElementById('catSearch');
    const sortSelect = document.getElementById('catSort');
    searchInput.value = state.q;
    sortSelect.value = state.sort;

    let searchTimer = 0;
    searchInput.addEventListener('input', (e) => {
      state.q = e.target.value;
      clearTimeout(searchTimer);
      if (!state.q.trim()) { renderGrid(); return; }
      searchTimer = setTimeout(renderGrid, 110);
    });
    sortSelect.addEventListener('change', (e) => {
      state.sort = e.target.value;
      renderGrid();
    });

    document.getElementById('feelingChips').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-feeling]');
      if (!btn) return;
      state.feeling = btn.dataset.feeling;
      renderChips();
      renderGrid();
    });
    document.getElementById('typeChips').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-type]');
      if (!btn) return;
      state.type = btn.dataset.type;
      renderChips();
      renderGrid();
    });

    renderChips();
    renderGrid();
  }

  document.addEventListener('DOMContentLoaded', init);
  document.addEventListener('bloom:langchange', () => { renderChips(); renderGrid(); });
})(window.Bloom);

/**
 * BLOOM — Comprehensive Store Operations & CRUD Admin Dashboard
 */
(function (B) {
  const { db, ui, t, i18n, fmt } = B;
  const pick = i18n.pick;

  const PRESET_ASSETS = Array.from({ length: 14 }, (_, i) => `assets/products/p${String(i + 1).padStart(2, '0')}_converted.webp`);
  const ALL_BADGES = ['bestseller', 'new', 'sale'];

  const state = {
    tab: 'overview',
    prodQ: '',
    prodFeeling: 'all',
    prodType: 'all',
    prodStatus: 'all',
    prodSort: 'newest',
    ordQ: '',
    ordStatus: 'all',
  };

  function compressImageFile(file, maxDim = 760, quality = 0.82) {
    return new Promise((resolve, reject) => {
      if (!file || !file.type.startsWith('image/')) return reject(new Error('invalid_type'));
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('read_error'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('img_error'));
        img.onload = () => {
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width >= height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          const canWebp = canvas.toDataURL('image/webp').startsWith('data:image/webp');
          const mime = canWebp ? 'image/webp' : 'image/jpeg';
          const ext = canWebp ? '.webp' : '.jpg';
          canvas.toBlob(
            (blob) => {
              if (!blob) return reject(new Error('blob_error'));
              const outName = (file.name || 'image').replace(/\.[^.]+$/, '') + ext;
              resolve(new File([blob], outName, { type: mime }));
            },
            mime,
            quality
          );
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function renderTabs() {
    const products = db.products.all({ all: true });
    const orders = db.orders.all();
    const coupons = db.coupons.all();
    const users = db.auth.users();
    const tabs = [
      { id: 'overview', icon: 'analytics', label: 'Ringkasan' },
      { id: 'products', icon: 'local_florist', label: `Produk (${products.length})` },
      { id: 'orders', icon: 'local_shipping', label: `Pesanan (${orders.length})` },
      { id: 'coupons', icon: 'sell', label: `Promo & Kupon (${coupons.length})` },
      { id: 'customers', icon: 'group', label: `Pelanggan & Ulasan (${users.length})` },
    ];
    document.getElementById('adminTabs').innerHTML = tabs.map((tb) => `
      <button type="button" class="adm-tab ${state.tab === tb.id ? 'active' : ''}" data-adm-tab="${tb.id}" data-ripple>
        <span class="material-symbols-rounded">${tb.icon}</span>
        <span>${tb.label}</span>
      </button>`).join('');
  }

  function renderOverview(root) {
    const orders = db.orders.all();
    const products = db.products.all({ all: true });
    const reviews = db.reviews.all();
    const users = db.auth.users();

    const validOrders = orders.filter((o) => o.status !== 'cancelled');
    const revenue = validOrders.reduce((s, o) => s + o.total, 0);
    const activeOrders = orders.filter((o) => ['awaiting_payment', 'paid', 'processing', 'shipped'].includes(o.status));
    const deliveredOrders = orders.filter((o) => o.status === 'delivered');
    const lowStock = products.filter((p) => p.stock > 0 && p.stock <= 5);
    const outStock = products.filter((p) => p.stock <= 0);
    const avgRating = reviews.length ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1) : '0.0';

    const kpis = [
      { label: 'Total Pendapatan', val: fmt.price(revenue), sub: `${validOrders.length} pesanan valid`, icon: 'payments' },
      { label: 'Perlu Diproses / Kirim', val: activeOrders.length, sub: `${deliveredOrders.length} selesai`, icon: 'pending_actions' },
      { label: 'Katalog Produk', val: products.length, sub: `${products.filter((p) => p.active !== false).length} aktif`, icon: 'local_florist' },
      { label: 'Stok Menipis / Habis', val: `${lowStock.length} / ${outStock.length}`, sub: 'batas menipis ≤5', icon: 'inventory_2' },
      { label: 'Pelanggan & Ulasan', val: users.length, sub: `${avgRating}★ (${reviews.length} ulasan)`, icon: 'star' },
    ];

    const maxStatusCount = Math.max(1, ...db.FLOW.concat(['cancelled']).map((st) => orders.filter((o) => o.status === st).length));
    const statusBars = db.FLOW.concat(['cancelled']).map((st) => {
      const cnt = orders.filter((o) => o.status === st).length;
      const pct = Math.round((cnt / maxStatusCount) * 100);
      return `<div class="adm-stat-row">
        <span>${ui.esc(t('status.' + st))}</span>
        <div class="progress" style="height:8px"><span style="--value:${pct}%"></span></div>
        <strong>${cnt}</strong>
      </div>`;
    }).join('');

    const revByFeeling = db.FEELINGS.map((f) => {
      const sum = validOrders.reduce((acc, o) => acc + o.items.reduce((s2, it) => {
        const p = db.products.get(it.productId);
        return s2 + (p && p.feeling === f ? (it.price || 0) * it.qty : 0);
      }, 0), 0);
      return { f, sum };
    });
    const maxRev = Math.max(1, ...revByFeeling.map((x) => x.sum));
    const catBars = revByFeeling.map((x) => {
      const pct = Math.round((x.sum / maxRev) * 100);
      return `<div class="adm-stat-row">
        <span>${ui.esc(t('feeling.' + x.f))}</span>
        <div class="progress" style="height:8px"><span style="--value:${pct}%"></span></div>
        <strong>${fmt.price(x.sum)}</strong>
      </div>`;
    }).join('');

    const topProducts = products.slice().sort((a, b) => (b.sold || 0) - (a.sold || 0)).slice(0, 5);
    const recentOrders = orders.slice(0, 5);

    root.innerHTML = `
      <div class="stack" style="gap:24px">
        <div class="kpi-grid">${kpis.map((k) => `
          <div class="card card-elevated">
            <div class="row row-between"><span class="body-small muted">${k.label}</span><span class="material-symbols-rounded" style="color:var(--md-sys-color-primary)">${k.icon}</span></div>
            <div class="headline-small" style="margin-top:8px">${k.val}</div>
            <div class="body-small muted" style="margin-top:4px">${k.sub}</div>
          </div>`).join('')}</div>

        <div class="adm-split">
          <div class="card card-elevated stack" style="gap:12px">
            <h2 class="title-medium">Distribusi Status Pesanan</h2>
            ${statusBars}
          </div>
          <div class="card card-elevated stack" style="gap:12px">
            <h2 class="title-medium">Penjualan per Kategori Perasaan</h2>
            ${catBars}
          </div>
        </div>

        <div class="adm-split">
          <div class="card card-elevated stack" style="gap:12px">
            <div class="row row-between">
              <h2 class="title-medium">Produk Terlaris</h2>
              <button type="button" class="btn btn-text btn-sm" data-adm-goto="products">Lihat semua</button>
            </div>
            ${topProducts.map((p) => `
              <div class="row row-between" style="gap:12px">
                <div class="row" style="gap:10px;min-width:0">
                  <div class="adm-thumb">${ui.productImage(p, { cls: 'square' })}</div>
                  <div style="min-width:0">
                    <div class="title-small" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${ui.esc(pick(p.name))}</div>
                    <div class="body-small muted">${p.sold || 0} terjual · stok ${p.stock}</div>
                  </div>
                </div>
                <strong>${fmt.price(p.price)}</strong>
              </div>`).join('')}
          </div>

          <div class="card card-elevated stack" style="gap:12px">
            <div class="row row-between">
              <h2 class="title-medium">Aktivitas Pesanan Terbaru</h2>
              <button type="button" class="btn btn-text btn-sm" data-adm-goto="orders">Kelola pesanan</button>
            </div>
            ${recentOrders.map((o) => `
              <div class="row row-between" style="gap:10px">
                <div>
                  <div class="title-small">${ui.esc(o.id)} · ${ui.esc(o.recipient?.name || '-')}</div>
                  <div class="body-small muted">${fmt.dateTime(o.createdAt)} · ${fmt.price(o.total)}</div>
                </div>
                <div class="row" style="gap:6px">
                  ${ui.statusPill(o.status)}
                  <button type="button" class="icon-btn sm" data-inspect-order="${o.id}" title="Kelola pengiriman"><span class="material-symbols-rounded">local_shipping</span></button>
                </div>
              </div>`).join('')}
          </div>
        </div>
      </div>`;
  }

  function filteredProducts() {
    let list = db.products.all({ all: true });
    const q = state.prodQ.trim().toLowerCase();
    if (q) {
      list = list.filter((p) => [p.sku, p.name?.id, p.name?.en, p.flowers?.id, p.desc?.id].join(' ').toLowerCase().includes(q));
    }
    if (state.prodFeeling !== 'all') list = list.filter((p) => p.feeling === state.prodFeeling);
    if (state.prodType !== 'all') list = list.filter((p) => p.type === state.prodType);
    if (state.prodStatus === 'active') list = list.filter((p) => p.active !== false);
    else if (state.prodStatus === 'archived') list = list.filter((p) => p.active === false);
    else if (state.prodStatus === 'low') list = list.filter((p) => p.stock > 0 && p.stock <= 5);
    else if (state.prodStatus === 'out') list = list.filter((p) => p.stock <= 0);
    else if (state.prodStatus === 'promo') list = list.filter((p) => p.compareAt > p.price);

    if (state.prodSort === 'newest') list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    else if (state.prodSort === 'popular') list.sort((a, b) => (b.sold || 0) - (a.sold || 0));
    else if (state.prodSort === 'price_desc') list.sort((a, b) => b.price - a.price);
    else if (state.prodSort === 'price_asc') list.sort((a, b) => a.price - b.price);
    else if (state.prodSort === 'stock_asc') list.sort((a, b) => a.stock - b.stock);
    return list;
  }

  function renderProducts(root) {
    const list = filteredProducts();
    root.innerHTML = `
      <div class="stack" style="gap:16px">
        <div class="adm-toolbar">
          <div class="field grow" style="min-width:220px"><div class="field-box"><input id="admProdQ" placeholder=" " value="${ui.esc(state.prodQ)}"><label for="admProdQ">Cari nama, SKU, bunga, deskripsi...</label></div></div>
          <div class="field"><div class="field-box has-select"><select id="admProdFeeling"><option value="all">Semua Perasaan</option>${db.FEELINGS.map((f) => `<option value="${f}" ${state.prodFeeling === f ? 'selected' : ''}>${t('feeling.' + f)}</option>`).join('')}</select><label for="admProdFeeling">Perasaan</label></div></div>
          <div class="field"><div class="field-box has-select"><select id="admProdType"><option value="all">Semua Jenis</option>${db.TYPES.map((tp) => `<option value="${tp}" ${state.prodType === tp ? 'selected' : ''}>${t('type.' + tp)}</option>`).join('')}</select><label for="admProdType">Jenis</label></div></div>
          <div class="field"><div class="field-box has-select"><select id="admProdStatus">
            <option value="all" ${state.prodStatus === 'all' ? 'selected' : ''}>Semua Status</option>
            <option value="active" ${state.prodStatus === 'active' ? 'selected' : ''}>Aktif di Katalog</option>
            <option value="archived" ${state.prodStatus === 'archived' ? 'selected' : ''}>Diarsipkan</option>
            <option value="low" ${state.prodStatus === 'low' ? 'selected' : ''}>Stok Menipis (≤5)</option>
            <option value="out" ${state.prodStatus === 'out' ? 'selected' : ''}>Stok Habis</option>
            <option value="promo" ${state.prodStatus === 'promo' ? 'selected' : ''}>Harga Promo</option>
          </select><label for="admProdStatus">Status</label></div></div>
          <div class="field"><div class="field-box has-select"><select id="admProdSort">
            <option value="newest" ${state.prodSort === 'newest' ? 'selected' : ''}>Terbaru</option>
            <option value="popular" ${state.prodSort === 'popular' ? 'selected' : ''}>Terlaris</option>
            <option value="price_desc" ${state.prodSort === 'price_desc' ? 'selected' : ''}>Harga Tertinggi</option>
            <option value="price_asc" ${state.prodSort === 'price_asc' ? 'selected' : ''}>Harga Terendah</option>
            <option value="stock_asc" ${state.prodSort === 'stock_asc' ? 'selected' : ''}>Stok Tersedikit</option>
          </select><label for="admProdSort">Urutkan</label></div></div>
        </div>

        <div class="body-small muted" id="admProdCount">Menampilkan ${list.length} produk</div>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Produk</th><th>Kategori &amp; Detail</th><th>Harga</th><th>Stok</th><th>Publikasi</th><th>Aksi</th></tr></thead>
            <tbody id="admProdTbody">${productRowsHtml(list)}</tbody>
          </table>
        </div>
      </div>`;
  }

  function productRowsHtml(list) {
    if (!list.length) return `<tr><td colspan="6" style="text-align:center;padding:32px" class="muted">Tidak ada produk yang sesuai filter.</td></tr>`;
    return list.map((p) => {
      const disc = p.compareAt > p.price ? Math.round(((p.compareAt - p.price) / p.compareAt) * 100) : 0;
      return `<tr>
        <td>
          <div class="row" style="gap:12px">
            <div class="adm-thumb">${ui.productImage(p, { cls: 'square' })}</div>
            <div>
              <div><strong>${ui.esc(p.name?.id || pick(p.name))}</strong></div>
              <div class="body-small muted">${ui.esc(p.name?.en || '')}${p.sku ? ` · <code>${ui.esc(p.sku)}</code>` : ''}</div>
            </div>
          </div>
        </td>
        <td>
          <div>${t('feeling.' + p.feeling)} · ${t('type.' + p.type)}</div>
          <div class="row row-wrap" style="gap:4px;margin-top:4px">${(p.badges || []).map((b) => `<span class="pill" style="height:22px;padding:0 8px;font-size:.68rem">${t('badge.' + b)}</span>`).join('')}</div>
        </td>
        <td>
          <div><strong>${fmt.price(p.price)}</strong></div>
          ${disc ? `<div class="body-small muted"><span style="text-decoration:line-through">${fmt.price(p.compareAt)}</span> <span style="color:var(--md-sys-color-primary)">-${disc}%</span></div>` : `<div class="body-small muted">${p.sold || 0} terjual</div>`}
        </td>
        <td>
          <div class="adm-inline-stock">
            <button type="button" class="icon-btn sm outlined" data-stock-delta="${p.id}" data-delta="-1" aria-label="Kurangi stok"><span class="material-symbols-rounded">remove</span></button>
            <strong style="min-width:26px;text-align:center;color:${p.stock <= 0 ? 'var(--md-sys-color-error)' : p.stock <= 5 ? 'var(--md-sys-color-tertiary)' : 'inherit'}">${p.stock}</strong>
            <button type="button" class="icon-btn sm outlined" data-stock-delta="${p.id}" data-delta="1" aria-label="Tambah stok"><span class="material-symbols-rounded">add</span></button>
          </div>
        </td>
        <td>
          <input type="checkbox" class="switch" data-toggle-active="${p.id}" ${p.active !== false ? 'checked' : ''} aria-label="Aktifkan produk">
        </td>
        <td>
          <div class="row" style="gap:2px">
            <a href="product.html?id=${encodeURIComponent(p.id)}" class="icon-btn sm" title="Lihat di toko"><span class="material-symbols-rounded">open_in_new</span></a>
            <button type="button" class="icon-btn sm" data-edit-prod="${p.id}" title="Edit lengkap"><span class="material-symbols-rounded">edit</span></button>
            <button type="button" class="icon-btn sm" data-dup-prod="${p.id}" title="Duplikat produk"><span class="material-symbols-rounded">content_copy</span></button>
            <button type="button" class="icon-btn sm" data-del-prod="${p.id}" title="Hapus produk"><span class="material-symbols-rounded">delete</span></button>
          </div>
        </td>
      </tr>`;
    }).join('');
  }

  function filteredOrders() {
    let list = db.orders.all();
    const q = state.ordQ.trim().toLowerCase();
    if (q) {
      list = list.filter((o) => [o.id, o.tracking?.resi, o.recipient?.name, o.recipient?.phone, o.recipient?.city].join(' ').toLowerCase().includes(q));
    }
    if (state.ordStatus !== 'all') list = list.filter((o) => o.status === state.ordStatus);
    return list;
  }

  function orderRowsHtml(list) {
    if (!list.length) return `<tr><td colspan="7" style="text-align:center;padding:32px" class="muted">Tidak ada pesanan ditemukan.</td></tr>`;
    return list.map((o) => `
      <tr>
        <td>
          <div><strong>${ui.esc(o.id)}</strong></div>
          <div class="body-small muted">${ui.esc(o.tracking?.resi || '-')}</div>
        </td>
        <td>
          <div>${ui.esc(o.recipient?.name || '-')}</div>
          <div class="body-small muted">${ui.esc(o.recipient?.city || '')} · ${o.items.length} item</div>
        </td>
        <td>
          <div class="body-small"><strong>${ui.esc(o.tracking?.courier?.name || 'Menunggu kurir')}</strong></div>
          <div class="body-small muted">${o.tracking?.displayEtaAt ? fmt.dateTime(o.tracking.displayEtaAt) : '-'}</div>
        </td>
        <td><strong>${fmt.price(o.total)}</strong></td>
        <td>${ui.statusPill(o.status)}</td>
        <td>
          <select class="btn btn-outlined btn-sm" data-order-status="${o.id}">
            ${db.FLOW.concat(['cancelled']).map((s) => `<option value="${s}" ${o.status === s ? 'selected' : ''}>${t('status.' + s)}</option>`).join('')}
          </select>
        </td>
        <td>
          <div class="row" style="gap:2px">
            <button type="button" class="icon-btn sm" data-inspect-order="${o.id}" title="Kelola pengiriman & log"><span class="material-symbols-rounded">local_shipping</span></button>
            <a href="tracking.html?order=${encodeURIComponent(o.id)}" class="icon-btn sm" title="Buka halaman lacak"><span class="material-symbols-rounded">open_in_new</span></a>
            <button type="button" class="icon-btn sm" data-del-order="${ui.esc(o.id)}" title="Hapus riwayat pesanan"><span class="material-symbols-rounded">delete</span></button>
          </div>
        </td>
      </tr>`).join('');
  }

  function renderOrders(root) {
    const list = filteredOrders();
    root.innerHTML = `
      <div class="stack" style="gap:16px">
        <div class="adm-toolbar">
          <div class="field grow" style="min-width:240px"><div class="field-box"><input id="admOrdQ" placeholder=" " value="${ui.esc(state.ordQ)}"><label for="admOrdQ">Cari Order ID, Resi, Penerima, Kota...</label></div></div>
          <div class="field"><div class="field-box has-select"><select id="admOrdStatus">
            <option value="all" ${state.ordStatus === 'all' ? 'selected' : ''}>Semua Status</option>
            ${db.FLOW.concat(['cancelled']).map((s) => `<option value="${s}" ${state.ordStatus === s ? 'selected' : ''}>${t('status.' + s)}</option>`).join('')}
          </select><label for="admOrdStatus">Filter Status</label></div></div>
        </div>

        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Order ID &amp; Resi</th><th>Penerima</th><th>Kurir &amp; ETA</th><th>Total</th><th>Status</th><th>Ubah Cepat</th><th>Detail</th></tr></thead>
            <tbody id="admOrdTbody">${orderRowsHtml(list)}</tbody>
          </table>
        </div>
      </div>`;
  }

  function renderCoupons(root) {
    const list = db.coupons.all();
    root.innerHTML = `
      <div class="stack" style="gap:16px">
        <div class="row row-between row-wrap">
          <div><h2 class="title-large">Kelola Promo &amp; Kupon</h2><p class="body-small muted">Kode kupon langsung aktif pada halaman Checkout.</p></div>
          <button type="button" class="btn btn-filled" data-open-coupon="" data-ripple><span class="material-symbols-rounded">add</span><span>Buat Kupon Baru</span></button>
        </div>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Kode Promo</th><th>Keterangan</th><th>Tipe &amp; Nilai</th><th>Min. Belanja</th><th>Aktif</th><th>Aksi</th></tr></thead>
            <tbody>
              ${list.map((c) => `
                <tr>
                  <td><code><strong>${ui.esc(c.code)}</strong></code></td>
                  <td>${ui.esc(pick(c.label))}</td>
                  <td>${c.type === 'percent' ? `Diskon ${c.value}%` : c.type === 'fixed' ? `Potongan ${fmt.price(c.value)}` : 'Gratis Ongkir'}</td>
                  <td>${c.min ? fmt.price(c.min) : 'Tanpa minimum'}</td>
                  <td><input type="checkbox" class="switch" data-toggle-coupon="${ui.esc(c.code)}" ${c.active !== false ? 'checked' : ''} aria-label="Aktifkan kupon"></td>
                  <td>
                    <button type="button" class="icon-btn sm" data-open-coupon="${ui.esc(c.code)}" title="Ubah"><span class="material-symbols-rounded">edit</span></button>
                    <button type="button" class="icon-btn sm" data-del-coupon="${ui.esc(c.code)}" title="Hapus"><span class="material-symbols-rounded">delete</span></button>
                  </td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>`;
  }

  function renderCustomers(root) {
    const me = db.auth.current();
    const users = db.auth.users();
    const orders = db.orders.all();
    const reviews = db.reviews.all();

    root.innerHTML = `
      <div class="stack" style="gap:28px">
        <div>
          <h2 class="title-large" style="margin-bottom:12px">Akun Pengguna Terdaftar</h2>
          <div class="table-wrap">
            <table class="table">
              <thead><tr><th>Nama</th><th>Email &amp; Telepon</th><th>Pesanan</th><th>Total Belanja</th><th>Role</th><th>Aksi</th></tr></thead>
              <tbody>
                ${users.map((u) => {
                  const uOrders = orders.filter((o) => o.userId === u.id && o.status !== 'cancelled');
                  const spent = uOrders.reduce((s, o) => s + o.total, 0);
                  const isSelf = me && me.id === u.id;
                  return `<tr>
                    <td><strong>${ui.esc(u.name)}</strong>${isSelf ? ' <span class="pill" style="height:20px;padding:0 8px;font-size:.65rem">Anda</span>' : ''}</td>
                    <td><div>${ui.esc(u.email)}</div><div class="body-small muted">${ui.esc(u.phone || '-')}</div></td>
                    <td>${uOrders.length}</td>
                    <td>${fmt.price(spent)}</td>
                    <td>
                      <select class="btn btn-outlined btn-sm" data-user-role="${u.id}" ${isSelf ? 'disabled' : ''}>
                        <option value="customer" ${u.role === 'customer' ? 'selected' : ''}>Customer</option>
                        <option value="admin" ${u.role === 'admin' ? 'selected' : ''}>Admin</option>
                      </select>
                    </td>
                    <td><button type="button" class="icon-btn sm" data-del-user="${u.id}" ${isSelf ? 'disabled' : ''} title="Hapus akun"><span class="material-symbols-rounded">delete</span></button></td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div>
          <h2 class="title-large" style="margin-bottom:12px">Moderasi Ulasan Pelanggan</h2>
          <div class="table-wrap">
            <table class="table">
              <thead><tr><th>Produk</th><th>Pengulas</th><th>Rating</th><th>Ulasan</th><th>Aksi</th></tr></thead>
              <tbody>
                ${reviews.map((r) => {
                  const p = db.products.get(r.productId);
                  return `<tr>
                    <td>${ui.esc(p ? pick(p.name) : r.productId)}</td>
                    <td><strong>${ui.esc(r.userName)}</strong>${r.verified ? '<div class="body-small muted">Terverifikasi</div>' : ''}</td>
                    <td>${r.rating}★</td>
                    <td><div><strong>${ui.esc(pick(r.title))}</strong></div><div class="body-small muted">${ui.esc(pick(r.text))}</div></td>
                    <td><button type="button" class="icon-btn sm" data-del-rev="${r.id}" title="Hapus ulasan"><span class="material-symbols-rounded">delete</span></button></td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>`;
  }

  function openProductDialog(existing) {
    const p = existing ? JSON.parse(JSON.stringify(existing)) : {
      sku: 'BLM-' + String(Math.floor(100 + Math.random() * 899)),
      name: { id: '', en: '' },
      desc: { id: '', en: '' },
      flowers: { id: '', en: '' },
      meaning: { id: '', en: '' },
      careTips: { id: 'Ganti air setiap 2 hari dan potong miring ujung tangkai 1 cm.', en: 'Change water every 2 days and trim stems diagonally by 1 cm.' },
      dimensions: '± 42 × 32 cm',
      feeling: 'love',
      type: 'bouquet',
      price: 350000,
      compareAt: 0,
      sizePrices: { s: '', m: '', l: '' },
      stock: 15,
      sold: 0,
      badges: [],
      image: PRESET_ASSETS[0],
      images: [],
      hue: [345, 20],
      petals: 6,
      active: true,
    };
    let currentImage = p.image || '';
    let extraImages = Array.isArray(p.images) ? p.images.slice() : [];

    ui.dialog({
      title: existing ? `Ubah Produk: ${pick(p.name)}` : 'Tambah Produk Baru',
      icon: 'local_florist',
      size: 'lg',
      body: `
        <div class="adm-prod-dlg">
          <div class="stack" style="gap:12px">
            <div class="form-grid">
              <div class="field"><div class="field-box"><input id="npNameId" type="text" maxlength="200" placeholder=" " required value="${ui.esc(p.name?.id || '')}"><label for="npNameId">Nama Produk (ID) *</label></div></div>
              <div class="field"><div class="field-box"><input id="npNameEn" type="text" maxlength="200" placeholder=" " value="${ui.esc(p.name?.en || '')}"><label for="npNameEn">Product Name (EN)</label></div></div>
              <div class="field"><div class="field-box"><input id="npSku" type="text" maxlength="64" placeholder=" " value="${ui.esc(p.sku || '')}"><label for="npSku">Kode SKU</label></div></div>
              <div class="field"><div class="field-box"><input id="npDim" type="text" maxlength="100" placeholder=" " value="${ui.esc(p.dimensions || '')}"><label for="npDim">Dimensi / Ukuran Fisik</label></div></div>
              <div class="field"><div class="field-box has-select"><select id="npFeeling">${db.FEELINGS.map((f) => `<option value="${f}" ${p.feeling === f ? 'selected' : ''}>${t('feeling.' + f)}</option>`).join('')}</select><label for="npFeeling">Perasaan</label></div></div>
              <div class="field"><div class="field-box has-select"><select id="npType">${db.TYPES.map((tp) => `<option value="${tp}" ${p.type === tp ? 'selected' : ''}>${t('type.' + tp)}</option>`).join('')}</select><label for="npType">Jenis Rangkaian</label></div></div>
            </div>

            <div class="field"><div class="field-box"><textarea id="npDescId" maxlength="2000" placeholder=" ">${ui.esc(p.desc?.id || '')}</textarea><label for="npDescId">Deskripsi Produk (ID) *</label></div></div>
            <div class="field"><div class="field-box"><textarea id="npDescEn" maxlength="2000" placeholder=" ">${ui.esc(p.desc?.en || '')}</textarea><label for="npDescEn">Product Description (EN)</label></div></div>

            <div class="form-grid">
              <div class="field"><div class="field-box"><input id="npFlowersId" type="text" maxlength="2000" placeholder=" " value="${ui.esc(p.flowers?.id || '')}"><label for="npFlowersId">Komposisi Bunga (ID)</label></div></div>
              <div class="field"><div class="field-box"><input id="npFlowersEn" type="text" maxlength="2000" placeholder=" " value="${ui.esc(p.flowers?.en || '')}"><label for="npFlowersEn">Flower Composition (EN)</label></div></div>
              <div class="field"><div class="field-box"><input id="npMeanId" type="text" maxlength="2000" placeholder=" " value="${ui.esc(p.meaning?.id || '')}"><label for="npMeanId">Makna Bunga (ID)</label></div></div>
              <div class="field"><div class="field-box"><input id="npMeanEn" type="text" maxlength="2000" placeholder=" " value="${ui.esc(p.meaning?.en || '')}"><label for="npMeanEn">Flower Meaning (EN)</label></div></div>
              <div class="field"><div class="field-box"><input id="npCareId" type="text" maxlength="2000" placeholder=" " value="${ui.esc(p.careTips?.id || '')}"><label for="npCareId">Tips Perawatan (ID)</label></div></div>
              <div class="field"><div class="field-box"><input id="npCareEn" type="text" maxlength="2000" placeholder=" " value="${ui.esc(p.careTips?.en || '')}"><label for="npCareEn">Care Tips (EN)</label></div></div>
            </div>

            <div class="form-grid">
              <div class="field"><div class="field-box"><input id="npPrice" type="number" min="1000" max="100000000" step="1" placeholder=" " required value="${p.price}"><label for="npPrice">Harga Classic (Rp) *</label></div></div>
              <div class="field"><div class="field-box"><input id="npCompareAt" type="number" min="0" max="100000000" step="1" placeholder=" " value="${p.compareAt || 0}"><label for="npCompareAt">Harga Coret / Promo (Rp)</label></div></div>
              <div class="field"><div class="field-box"><input id="npPriceS" type="number" min="0" max="100000000" step="1" placeholder=" " value="${p.sizePrices?.s || ''}"><label for="npPriceS">Harga Petite (opsional)</label></div></div>
              <div class="field"><div class="field-box"><input id="npPriceL" type="number" min="0" max="100000000" step="1" placeholder=" " value="${p.sizePrices?.l || ''}"><label for="npPriceL">Harga Grand (opsional)</label></div></div>
              <div class="field"><div class="field-box"><input id="npStock" type="number" min="0" max="100000" step="1" placeholder=" " required value="${p.stock}"><label for="npStock">Stok Tersedia *</label></div></div>
              <div class="field"><div class="field-box"><input id="npSold" type="number" min="0" max="10000000" step="1" placeholder=" " value="${p.sold || 0}"><label for="npSold">Jumlah Terjual</label></div></div>
            </div>

            <div class="stack" style="gap:8px;padding:12px;border-radius:16px;background:var(--md-sys-color-surface-container)">
              <div class="label-large">Badge &amp; Publikasi Katalog</div>
              <div class="row row-wrap" style="gap:16px">
                ${ALL_BADGES.map((b) => `<label class="check-row"><input type="checkbox" class="checkbox" data-np-badge="${b}" ${(p.badges || []).includes(b) ? 'checked' : ''}><span>${t('badge.' + b)}</span></label>`).join('')}
                <label class="check-row"><input type="checkbox" class="switch" id="npActive" ${p.active !== false ? 'checked' : ''}><span>Tampilkan di Katalog</span></label>
              </div>
            </div>
          </div>

          <div class="adm-preview-box">
            <div class="label-large">Gambar &amp; Preview Produk</div>
            <div class="adm-preview-img" id="npPreviewWrap"><img id="npPreviewImg" src="${ui.esc(currentImage)}" alt="Preview" onerror="this.style.opacity=0"></div>
            <div>
              <div class="title-small" id="npPreviewName">${ui.esc(p.name?.id || 'Nama Produk')}</div>
              <div class="body-small" id="npPreviewPrice" style="color:var(--md-sys-color-primary)">${fmt.price(p.price)}</div>
            </div>

            <div class="adm-upload-row">
              <label class="btn btn-tonal btn-sm" style="cursor:pointer">
                <span class="material-symbols-rounded">upload_file</span>
                <span>Upload Foto</span>
                <input type="file" id="npFileMain" accept="image/*" hidden>
              </label>
              <label class="btn btn-outlined btn-sm" style="cursor:pointer" title="Tambah foto galeri produk">
                <span class="material-symbols-rounded">add_photo_alternate</span>
                <span>+ Galeri</span>
                <input type="file" id="npFileGallery" accept="image/*" multiple hidden>
              </label>
            </div>

            <div class="field" style="--field-bg:var(--md-sys-color-surface-container)">
              <div class="field-box"><input id="npImgUrl" type="text" maxlength="500" placeholder=" " value="${ui.esc(currentImage)}"><label for="npImgUrl">URL atau Path Gambar Utama</label></div>
            </div>

            <div>
              <div class="label-small muted">Atau pilih cepat dari aset toko:</div>
              <div class="adm-asset-grid" id="npAssetPicker">
                ${PRESET_ASSETS.map((src) => `<button type="button" class="adm-asset-btn ${currentImage === src ? 'selected' : ''}" data-pick-asset="${src}" title="${src}"><img src="${src}" alt=""></button>`).join('')}
              </div>
            </div>

            <div class="stack" style="gap:6px">
              <div class="label-small muted">Galeri Foto Tambahan (<span id="npGalCount">${extraImages.length}</span>)</div>
              <div class="row row-wrap" id="npGalChips" style="gap:6px"></div>
            </div>
          </div>
        </div>`,
      actions: [
        { label: t('action.cancel'), value: false },
        {
          label: t('action.save'),
          variant: 'filled',
          icon: 'save',
          onClick: async (dlg) => {
            const nameId = dlg.querySelector('#npNameId').value.trim();
            const nameEn = dlg.querySelector('#npNameEn').value.trim() || nameId;
            const descId = dlg.querySelector('#npDescId').value.trim() || `Rangkaian ${nameId} segar pilihan Bloom Studio.`;
            const descEn = dlg.querySelector('#npDescEn').value.trim() || descId;
            const priceEl = dlg.querySelector('#npPrice');
            const nameEl = dlg.querySelector('#npNameId');
            const price = Math.round(+priceEl.value);
            const compareAt = Math.max(0, Math.round(+dlg.querySelector('#npCompareAt').value || 0));
            const stock = Math.max(0, Math.round(+dlg.querySelector('#npStock').value || 0));
            const sold = Math.max(0, Math.round(+dlg.querySelector('#npSold').value || 0));
            nameEl.closest('.field').classList.toggle('error', !nameId);
            priceEl.closest('.field').classList.toggle('error', !(price > 0));
            if (!nameId || !(price > 0)) {
              ui.snackbar('Nama produk dan harga wajib diisi', { icon: 'error' });
              const firstErr = !nameId ? nameEl : priceEl;
              firstErr.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
              firstErr.focus?.();
              return false;
            }
            const psVal = Math.round(+dlg.querySelector('#npPriceS').value || 0);
            const plVal = Math.round(+dlg.querySelector('#npPriceL').value || 0);
            const sizePrices = (psVal > 0 || plVal > 0) ? { ...(psVal > 0 ? { s: psVal } : {}), m: price, ...(plVal > 0 ? { l: plVal } : {}) } : null;
            const badges = [...dlg.querySelectorAll('[data-np-badge]:checked')].map((c) => c.dataset.npBadge);
            const flowersId = dlg.querySelector('#npFlowersId').value.trim() || 'Bunga segar musiman pilihan florist';
            const flowersEn = dlg.querySelector('#npFlowersEn').value.trim() || flowersId;
            const meanId = dlg.querySelector('#npMeanId').value.trim() || 'Rangkaian penuh makna untuk setiap momen istimewa.';
            const meanEn = dlg.querySelector('#npMeanEn').value.trim() || meanId;
            const careId = dlg.querySelector('#npCareId').value.trim() || p.careTips?.id || '';
            const careEn = dlg.querySelector('#npCareEn').value.trim() || p.careTips?.en || careId;

            try {
              const payload = {
                ...(existing?.id ? { id: existing.id } : {}),
                sku: dlg.querySelector('#npSku').value.trim() || p.sku,
                dimensions: dlg.querySelector('#npDim').value.trim() || p.dimensions,
                name: { id: nameId, en: nameEn },
                desc: { id: descId, en: descEn },
                flowers: { id: flowersId, en: flowersEn },
                meaning: { id: meanId, en: meanEn },
                careTips: { id: careId, en: careEn },
                feeling: dlg.querySelector('#npFeeling').value,
                type: dlg.querySelector('#npType').value,
                price,
                compareAt,
                sizePrices,
                stock,
                sold,
                badges,
                image: dlg.querySelector('#npImgUrl').value.trim() || currentImage,
                images: extraImages.slice(0, 6),
                active: dlg.querySelector('#npActive').checked,
              };
              const saved = await db.products.save(payload);
              if (!saved) return false;
              ui.snackbar(existing ? 'Produk diperbarui' : 'Produk baru ditambahkan', { icon: 'check_circle' });
              if (!existing) { state.tab = 'products'; state.prodSort = 'newest'; }
              render();
              return true;
            } catch (err) {
              ui.snackbar(err.message || 'Gagal menyimpan produk', { icon: 'error' });
              return false;
            }
          },
        },
      ],
      onOpen: (dlg) => {
        const previewImg = dlg.querySelector('#npPreviewImg');
        const imgUrlInput = dlg.querySelector('#npImgUrl');
        const galChips = dlg.querySelector('#npGalChips');
        const galCount = dlg.querySelector('#npGalCount');

        function syncPreview(src) {
          currentImage = src;
          previewImg.style.opacity = src ? 1 : 0;
          previewImg.src = src;
          dlg.querySelectorAll('[data-pick-asset]').forEach((b) => b.classList.toggle('selected', b.dataset.pickAsset === src));
        }

        function renderGal() {
          galCount.textContent = extraImages.length;
          galChips.innerHTML = extraImages.map((src, i) => `
            <span class="adm-gal-chip">
              <img src="${ui.esc(src)}" alt="">
              <span>Foto ${i + 2}</span>
              <button type="button" class="icon-btn sm" data-rm-gal="${i}" style="--_s:22px"><span class="material-symbols-rounded" style="font-size:15px">close</span></button>
            </span>`).join('');
        }
        renderGal();

        imgUrlInput.addEventListener('input', () => syncPreview(imgUrlInput.value.trim()));
        dlg.querySelector('#npNameId').addEventListener('input', (e) => {
          dlg.querySelector('#npPreviewName').textContent = e.target.value.trim() || 'Nama Produk';
        });
        dlg.querySelector('#npPrice').addEventListener('input', (e) => {
          dlg.querySelector('#npPreviewPrice').textContent = fmt.price(+e.target.value || 0);
        });
        dlg.querySelector('#npAssetPicker').addEventListener('click', (e) => {
          const btn = e.target.closest('[data-pick-asset]');
          if (!btn) return;
          imgUrlInput.value = btn.dataset.pickAsset;
          syncPreview(btn.dataset.pickAsset);
        });
        dlg.querySelector('#npFileMain').addEventListener('change', async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          try {
            const compressed = await compressImageFile(file);
            const { url } = await db.products.uploadImage(compressed);
            imgUrlInput.value = url;
            syncPreview(url);
            ui.snackbar('Gambar berhasil diunggah & dioptimasi', { icon: 'image' });
          } catch (err) {
            ui.snackbar(err.message || 'Gagal mengunggah gambar', { icon: 'error' });
          }
        });
        dlg.querySelector('#npFileGallery').addEventListener('change', async (e) => {
          const files = [...(e.target.files || [])];
          for (const f of files.slice(0, 4)) {
            try {
              const compressed = await compressImageFile(f, 640, 0.78);
              const { url } = await db.products.uploadImage(compressed);
              extraImages.push(url);
            } catch (err) {
              ui.snackbar(err.message || 'Gagal mengunggah foto galeri', { icon: 'error' });
            }
          }
          renderGal();
        });
        galChips.addEventListener('click', (e) => {
          const b = e.target.closest('[data-rm-gal]');
          if (!b) return;
          extraImages.splice(+b.dataset.rmGal, 1);
          renderGal();
        });
      },
    });
  }

  function openOrderModal(orderId) {
    const o = db.orders.get(orderId);
    if (!o) return;
    const trk = o.tracking || {};
    const etaDefault = trk.displayEtaAt ? new Date(trk.displayEtaAt - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '';
    ui.dialog({
      title: `Pesanan ${o.id}`,
      icon: 'local_shipping',
      size: 'lg',
      body: `
        <div class="stack" style="gap:16px">
          <div class="adm-split">
            <div class="track-subpanel">
              <div class="title-small">Penerima &amp; Alamat</div>
              <div class="body-medium"><strong>${ui.esc(o.recipient?.name || '-')}</strong> · ${ui.esc(o.recipient?.phone || '')}</div>
              <div class="body-small muted">${ui.esc([o.recipient?.address, o.recipient?.city, o.recipient?.postal].filter(Boolean).join(', '))}</div>
              ${o.cardMessage ? `<div class="body-small">Kartu: <em>"${ui.esc(o.cardMessage)}"</em></div>` : ''}
            </div>
            <div class="track-subpanel">
              <div class="title-small">Rincian Pembayaran (${fmt.price(o.total)})</div>
              ${o.items.map((it) => `<div class="row row-between body-small"><span>${it.qty}× ${ui.esc(pick(it.name))} (${t('size.' + (it.size || 'm'))})</span><strong>${fmt.price((it.price || 0) * it.qty)}</strong></div>`).join('')}
              <div class="body-small muted">Metode: ${t('pay.' + (o.payment?.method || 'bank'))} · ${ui.esc(o.payment?.status || '')}</div>
            </div>
          </div>

          <div class="form-grid">
            <div class="field"><div class="field-box has-select"><select id="aoStatus">${db.FLOW.concat(['cancelled']).map((s) => `<option value="${s}" ${o.status === s ? 'selected' : ''}>${t('status.' + s)}</option>`).join('')}</select><label for="aoStatus">Status Pesanan</label></div></div>
            <div class="field"><div class="field-box"><input id="aoResi" placeholder=" " value="${ui.esc(trk.resi || '')}"><label for="aoResi">Nomor Resi</label></div></div>
            <div class="field"><div class="field-box has-select"><select id="aoCourier">${db.COURIERS.map((c) => `<option value="${ui.esc(c.name)}" ${trk.courier?.name === c.name ? 'selected' : ''}>${ui.esc(c.name)} (${ui.esc(c.vehicle)})</option>`).join('')}</select><label for="aoCourier">Kurir</label></div></div>
            <div class="field"><div class="field-box"><input id="aoEta" type="datetime-local" value="${etaDefault}"><label for="aoEta">Estimasi Paket Tiba (ETA)</label></div></div>
            <div class="field"><div class="field-box"><input id="aoLoc" placeholder=" " value="${ui.esc(pick(trk.currentLocation) || '')}"><label for="aoLoc">Lokasi Checkpoint Terkini</label></div></div>
            <div class="field"><div class="field-box"><input id="aoNote" placeholder=" "><label for="aoNote">Tambahkan Keterangan Baru</label></div></div>
          </div>
          <label class="check-row"><input type="checkbox" class="switch" id="aoAutoProg" ${!o.manualHold ? 'checked' : ''}><span>Aktifkan Update Otomatis Bertahap (lacak real-time)</span></label>
        </div>`,
      actions: [
        { label: 'Tutup', value: false },
        {
          label: 'Simpan Pembaruan',
          variant: 'filled',
          icon: 'check',
          onClick: async (dlg) => {
            const etaRaw = dlg.querySelector('#aoEta').value;
            const etaMs = etaRaw ? new Date(etaRaw).getTime() : undefined;
            try {
              await db.orders.addTrackingLog(o.id, {
                status: dlg.querySelector('#aoStatus').value,
                resi: dlg.querySelector('#aoResi').value.trim(),
                courierName: dlg.querySelector('#aoCourier').value,
                ...(etaMs ? { displayEtaAt: etaMs } : {}),
                location: dlg.querySelector('#aoLoc').value.trim(),
                note: dlg.querySelector('#aoNote').value.trim(),
                manualHold: !dlg.querySelector('#aoAutoProg').checked,
              });
              ui.snackbar('Pengiriman & pelacakan diperbarui', { icon: 'local_shipping' });
              render();
              return true;
            } catch (err) {
              ui.snackbar(err.message || 'Gagal memperbarui pengiriman', { icon: 'error' });
              return false;
            }
          },
        },
      ],
    });
  }

  function openCouponModal(code) {
    const existing = code ? db.coupons.map()[code] : null;
    const c = existing || { code: '', type: 'percent', value: 15, min: 0, active: true, label: { id: 'Diskon spesial 15%', en: 'Special 15% off' } };
    ui.dialog({
      title: existing ? `Ubah Kupon ${c.code}` : 'Buat Kupon Promo Baru',
      icon: 'sell',
      size: 'sm',
      body: `<div class="stack" style="gap:12px">
        <div class="field"><div class="field-box"><input id="ncCode" type="text" maxlength="32" pattern="[A-Za-z0-9_-]+" data-input-kind="upper" placeholder=" " ${existing ? 'readonly' : ''} required value="${ui.esc(c.code)}"><label for="ncCode">Kode Kupon (huruf kapital)</label></div></div>
        <div class="form-grid">
          <div class="field"><div class="field-box has-select"><select id="ncType">
            <option value="percent" ${c.type === 'percent' ? 'selected' : ''}>Persentase (%)</option>
            <option value="fixed" ${c.type === 'fixed' ? 'selected' : ''}>Nominal (Rp)</option>
            <option value="shipping" ${c.type === 'shipping' ? 'selected' : ''}>Gratis Ongkir</option>
          </select><label for="ncType">Tipe Diskon</label></div></div>
          <div class="field"><div class="field-box"><input id="ncVal" type="number" min="0" max="${c.type === 'percent' ? 100 : 100000000}" step="1" placeholder=" " value="${c.type === 'shipping' ? 0 : c.value}" ${c.type === 'shipping' ? 'disabled' : ''}><label for="ncVal">Nilai Diskon</label></div></div>
        </div>
        <div class="field"><div class="field-box"><input id="ncMin" type="number" min="0" max="100000000" step="1" placeholder=" " value="${c.min || 0}"><label for="ncMin">Minimal Belanja (Rp)</label></div></div>
        <div class="field"><div class="field-box"><input id="ncLabelId" type="text" maxlength="160" placeholder=" " value="${ui.esc(c.label?.id || '')}"><label for="ncLabelId">Keterangan Promo (ID)</label></div></div>
        <div class="field"><div class="field-box"><input id="ncLabelEn" type="text" maxlength="160" placeholder=" " value="${ui.esc(c.label?.en || '')}"><label for="ncLabelEn">Promo Description (EN)</label></div></div>
        <label class="check-row"><input type="checkbox" class="switch" id="ncActive" ${c.active !== false ? 'checked' : ''}><span>Kupon Aktif</span></label>
      </div>`,
      actions: [
        { label: t('action.cancel'), value: false },
        {
          label: t('action.save'),
          variant: 'filled',
          onClick: async (dlg) => {
            const cCode = dlg.querySelector('#ncCode').value.trim().toUpperCase();
            if (!cCode || !/^[A-Z0-9_-]+$/.test(cCode)) { ui.snackbar('Kode kupon wajib huruf/angka (tanpa spasi)', { icon: 'error' }); return false; }
            const type = dlg.querySelector('#ncType').value;
            const rawVal = Math.round(+dlg.querySelector('#ncVal').value || 0);
            const value = type === 'shipping' ? 0 : type === 'percent' ? Math.min(100, Math.max(0, rawVal)) : Math.max(0, rawVal);
            const lbl = dlg.querySelector('#ncLabelId').value.trim() || cCode;
            const lblEn = dlg.querySelector('#ncLabelEn').value.trim() || c.label?.en || lbl;
            try {
              await db.coupons.save({
                code: cCode,
                type,
                value,
                min: Math.max(0, Math.round(+dlg.querySelector('#ncMin').value || 0)),
                label: { id: lbl, en: lblEn },
                active: dlg.querySelector('#ncActive').checked,
              });
              ui.snackbar('Kupon disimpan', { icon: 'check_circle' });
              if (!existing) state.tab = 'coupons';
              render();
              return true;
            } catch (err) {
              ui.snackbar(err.message || 'Gagal menyimpan kupon', { icon: 'error' });
              return false;
            }
          },
        },
      ],
      onOpen: (dlg) => {
        const typeEl = dlg.querySelector('#ncType');
        const valEl = dlg.querySelector('#ncVal');
        const syncType = () => {
          const tp = typeEl.value;
          valEl.disabled = tp === 'shipping';
          valEl.max = tp === 'percent' ? '100' : '100000000';
          if (tp === 'shipping') valEl.value = '0';
          else if (tp === 'percent' && +valEl.value > 100) valEl.value = '100';
        };
        typeEl?.addEventListener('change', syncType);
      },
    });
  }

  function render() {
    if (!ui.requireAdmin()) return;
    renderTabs();
    const root = document.getElementById('adminPanelRoot');
    if (state.tab === 'overview') renderOverview(root);
    else if (state.tab === 'products') renderProducts(root);
    else if (state.tab === 'orders') renderOrders(root);
    else if (state.tab === 'coupons') renderCoupons(root);
    else if (state.tab === 'customers') renderCustomers(root);
    requestAnimationFrame(() => B.motion?.resize?.());
  }

  document.addEventListener('DOMContentLoaded', async () => {
    await db.ready;
    if (!ui.requireAdmin()) return;
    try {
      await db.admin.load();
    } catch (err) {
      ui.snackbar(err.message || 'Gagal memuat data admin', { icon: 'error' });
      return;
    }
    render();

    document.getElementById('adminTabs').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-adm-tab]');
      if (!btn) return;
      state.tab = btn.dataset.admTab;
      render();
    });

    document.getElementById('addProductBtn').addEventListener('click', () => openProductDialog(null));
    document.getElementById('addCouponTopBtn').addEventListener('click', () => openCouponModal(null));

    const root = document.getElementById('adminPanelRoot');
    root.addEventListener('input', (e) => {
      if (e.target.id === 'admProdQ') {
        state.prodQ = e.target.value;
        const list = filteredProducts();
        const cnt = document.getElementById('admProdCount');
        const tbody = document.getElementById('admProdTbody');
        if (cnt) cnt.textContent = `Menampilkan ${list.length} produk`;
        if (tbody) tbody.innerHTML = productRowsHtml(list);
      }
      if (e.target.id === 'admOrdQ') {
        state.ordQ = e.target.value;
        const tbody = document.getElementById('admOrdTbody');
        if (tbody) tbody.innerHTML = orderRowsHtml(filteredOrders());
      }
    });
    root.addEventListener('change', async (e) => {
      if (e.target.id === 'admProdFeeling') { state.prodFeeling = e.target.value; return render(); }
      if (e.target.id === 'admProdType') { state.prodType = e.target.value; return render(); }
      if (e.target.id === 'admProdStatus') { state.prodStatus = e.target.value; return render(); }
      if (e.target.id === 'admProdSort') { state.prodSort = e.target.value; return render(); }
      if (e.target.id === 'admOrdStatus') { state.ordStatus = e.target.value; return render(); }

      try {
        const os = e.target.closest('[data-order-status]');
        if (os) {
          await db.orders.setStatus(os.dataset.orderStatus, os.value);
          ui.snackbar('Status pesanan diperbarui', { icon: 'check_circle' });
          return render();
        }
        const ta = e.target.closest('[data-toggle-active]');
        if (ta) {
          const p = db.products.get(ta.dataset.toggleActive);
          if (p) await db.products.save({ id: p.id, active: ta.checked });
          ui.snackbar(ta.checked ? 'Produk ditampilkan di katalog' : 'Produk diarsipkan', { icon: 'visibility' });
          return render();
        }
        const tc = e.target.closest('[data-toggle-coupon]');
        if (tc) {
          const c = db.coupons.map()[tc.dataset.toggleCoupon];
          if (c) await db.coupons.save(Object.assign({}, c, { active: tc.checked }));
          return render();
        }
        const ur = e.target.closest('[data-user-role]');
        if (ur) {
          await db.auth.setRole(ur.dataset.userRole, ur.value);
          ui.snackbar('Role akun diperbarui', { icon: 'admin_panel_settings' });
          return render();
        }
      } catch (err) {
        ui.snackbar(err.message || 'Gagal memperbarui data', { icon: 'error' });
        render();
      }
    });

    root.addEventListener('click', async (e) => {
      try {
        const go = e.target.closest('[data-adm-goto]');
        if (go) { state.tab = go.dataset.admGoto; return render(); }
        const editBtn = e.target.closest('[data-edit-prod]');
        if (editBtn) return openProductDialog(db.products.get(editBtn.dataset.editProd));
        const dupBtn = e.target.closest('[data-dup-prod]');
        if (dupBtn) {
          const src = db.products.get(dupBtn.dataset.dupProd);
          if (!src) return;
          const copy = JSON.parse(JSON.stringify(src));
          delete copy.id;
          copy.sku = (copy.sku || 'BLM') + '-COPY';
          copy.name = { id: `${src.name.id} (Salinan)`, en: `${src.name.en} (Copy)` };
          copy.sold = 0;
          await db.products.save(copy);
          ui.snackbar('Produk diduplikasi', { icon: 'content_copy' });
          return render();
        }
        const stockBtn = e.target.closest('[data-stock-delta]');
        if (stockBtn) {
          const p = db.products.get(stockBtn.dataset.stockDelta);
          if (!p) return;
          await db.products.save({ id: p.id, stock: Math.max(0, (p.stock || 0) + Number(stockBtn.dataset.delta)) });
          return render();
        }
        const delBtn = e.target.closest('[data-del-prod]');
        if (delBtn) {
          if (await ui.confirm({ title: 'Hapus produk?', body: 'Produk akan dihapus permanen dari katalog.', danger: true })) {
            await db.products.remove(delBtn.dataset.delProd);
            ui.snackbar('Produk dihapus', { icon: 'delete' });
            render();
          }
          return;
        }
        const insp = e.target.closest('[data-inspect-order]');
        if (insp) return openOrderModal(insp.dataset.inspectOrder);
        const delOrd = e.target.closest('[data-del-order]');
        if (delOrd) {
          const ordId = delOrd.dataset.delOrder;
          if (await ui.confirm({ title: 'Hapus riwayat pesanan?', body: `Pesanan ${ordId} akan dihapus permanen dari sistem.`, danger: true })) {
            await db.orders.adminRemove(ordId);
            ui.snackbar('Riwayat pesanan dihapus', { icon: 'delete' });
            render();
          }
          return;
        }
        const cpBtn = e.target.closest('[data-open-coupon]');
        if (cpBtn) return openCouponModal(cpBtn.dataset.openCoupon || null);
        const delCp = e.target.closest('[data-del-coupon]');
        if (delCp) {
          if (await ui.confirm({ title: 'Hapus kupon?', body: `Kode ${delCp.dataset.delCoupon} akan dihapus.`, danger: true })) {
            await db.coupons.remove(delCp.dataset.delCoupon);
            render();
          }
          return;
        }
        const delUser = e.target.closest('[data-del-user]');
        if (delUser) {
          if (await ui.confirm({ title: 'Hapus akun pengguna?', body: 'Akun ini tidak lagi dapat masuk.', danger: true })) {
            await db.auth.removeUser(delUser.dataset.delUser);
            render();
          }
          return;
        }
        const delRev = e.target.closest('[data-del-rev]');
        if (delRev) {
          if (await ui.confirm({ title: 'Hapus ulasan?', body: 'Ulasan akan dihapus dari halaman produk.', danger: true })) {
            await db.reviews.remove(delRev.dataset.delRev);
            render();
          }
        }
      } catch (err) {
        ui.snackbar(err.message || 'Operasi gagal', { icon: 'error' });
      }
    });
  });

  document.addEventListener('bloom:langchange', render);
})(window.Bloom);

/**
 * BLOOM — Customer Account & Activity Dashboard
 */
(function (B) {
  const { db, ui, t, i18n, fmt } = B;
  const pick = i18n.pick;

  i18n.add({
    id: {
      'acc.memberSince': 'Bergabung sejak {date}',
      'acc.tab.overview': 'Ringkasan',
      'acc.tab.orders': 'Pesanan ({n})',
      'acc.tab.wishlist': 'Favorit & Tas ({n})',
      'acc.tab.reviews': 'Ulasan ({n})',
      'acc.tab.addresses': 'Buku Alamat ({n})',
      'acc.tab.settings': 'Pengaturan & Personalisasi',
      'acc.tab.security': 'Keamanan & Hapus Akun',
      'acc.kpi.spent': 'Total Belanja',
      'acc.kpi.spentSub': '{n} pesanan berhasil',
      'acc.kpi.active': 'Pesanan Berjalan',
      'acc.kpi.activeSub': '{n} menunggu bayar',
      'acc.kpi.delivered': 'Pesanan Selesai',
      'acc.kpi.deliveredSub': 'Dari {n} total pesanan',
      'acc.kpi.saved': 'Favorit & Keranjang',
      'acc.kpi.savedSub': '{w} favorit · {c} di tas',
      'acc.kpi.reviews': 'Ulasan & Apresiasi',
      'acc.kpi.reviewsSub': '{h} suara terbantu',
      'acc.kpi.moment': 'Momen Favorit',
      'acc.kpi.momentSub': 'Berdasarkan pesananmu',
      'acc.kpi.noMoment': 'Belum ada',
      'acc.activeOrders': 'Pantau Pesanan Aktif',
      'acc.activityTitle': 'Aktivitas Akun Terkini',
      'acc.act.all': 'Semua',
      'acc.act.order': 'Pesanan',
      'acc.act.review': 'Ulasan',
      'acc.act.empty': 'Belum ada riwayat aktivitas.',
      'acc.act.orderDesc': 'Pesanan {id} · {status}',
      'acc.act.reviewDesc': 'Mengulas {title}',
      'acc.act.accountDesc': 'Akun BLOOM dibuat ({email})',
      'acc.wishPreview': 'Bunga Favorit Tersimpan',
      'acc.ord.search': 'Cari ID pesanan, resi, atau nama penerima…',
      'acc.ord.all': 'Semua',
      'acc.ord.active': 'Aktif',
      'acc.ord.awaiting': 'Belum Bayar',
      'acc.ord.delivered': 'Selesai',
      'acc.ord.cancelled': 'Dibatalkan',
      'acc.ord.reorder': 'Pesan Lagi',
      'acc.ord.reordered': 'Item pesanan ditambahkan ke keranjang',
      'acc.ord.cancel': 'Batalkan',
      'acc.ord.cancelTitle': 'Batalkan pesanan ini?',
      'acc.ord.cancelBody': 'Stok produk akan dikembalikan otomatis dan pesanan dibatalkan.',
      'acc.ord.cancelledMsg': 'Pesanan dibatalkan',
      'acc.ord.empty': 'Tidak ada pesanan yang cocok.',
      'acc.bagSummary': 'Ada {n} item di keranjang belanjamu',
      'acc.bagTotal': 'Subtotal sementara: {price}',
      'acc.openCart': 'Buka Keranjang',
      'acc.goCheckout': 'Lanjut Checkout',
      'acc.rev.emptyTitle': 'Belum ada ulasan',
      'acc.rev.emptyText': 'Bagikan pengalamanmu pada rangkaian bunga yang pernah kamu pesan.',
      'acc.rev.verified': 'Pembeli Terverifikasi',
      'acc.rev.helpful': '{n} merasa terbantu',
      'acc.rev.editTitle': 'Ubah Ulasan',
      'acc.rev.rating': 'Rating',
      'acc.rev.titleId': 'Judul Ulasan',
      'acc.rev.textId': 'Isi Ulasan',
      'acc.rev.saved': 'Ulasan diperbarui',
      'acc.rev.deleteTitle': 'Hapus ulasan ini?',
      'acc.rev.deleteBody': 'Ulasan yang dihapus tidak dapat dikembalikan.',
      'acc.rev.deleted': 'Ulasan dihapus',
      'acc.addr.add': 'Tambah Alamat',
      'acc.addr.edit': 'Ubah Alamat',
      'acc.addr.emptyTitle': 'Buku alamat masih kosong',
      'acc.addr.emptyText': 'Simpan alamat pengiriman favorit agar proses checkout lebih cepat.',
      'acc.addr.defaultBadge': 'Alamat Utama',
      'acc.addr.setDefault': 'Jadikan Utama',
      'acc.addr.label': 'Label Alamat (mis. Rumah, Kantor)',
      'acc.addr.name': 'Nama Penerima',
      'acc.addr.phone': 'Nomor Telepon',
      'acc.addr.street': 'Alamat Lengkap',
      'acc.addr.city': 'Kota / Kabupaten',
      'acc.addr.postal': 'Kode Pos',
      'acc.addr.saved': 'Buku alamat diperbarui',
      'acc.addr.deleteTitle': 'Hapus alamat ini?',
      'acc.addr.deleteBody': 'Alamat "{label}" akan dihapus dari buku alamatmu.',
      'acc.set.profileTitle': 'Profil & Bio',
      'acc.set.bio': 'Bio / Catatan Pribadi',
      'acc.set.saveProfile': 'Simpan Profil',
      'acc.set.profileSaved': 'Profil berhasil disimpan',
      'acc.set.avatarTitle': 'Personalisasi Avatar',
      'acc.set.avatarColor': 'Warna Latar Avatar',
      'acc.set.avatarIcon': 'Ikon Avatar',
      'acc.set.saveAvatar': 'Simpan Avatar',
      'acc.set.avatarSaved': 'Avatar berhasil disimpan',
      'acc.set.avatarCustom': 'Warna kustom avatar',
      'acc.set.avatarDirty': 'Perubahan belum disimpan',
      'acc.set.themeTitle': 'Tema Material You & Bahasa',
      'acc.set.themeDesc': 'Tersinkronisasi ke akunmu sehingga tampilan tetap konsisten di semua perangkat.',
      'acc.set.language': 'Bahasa Tampilan',
      'acc.set.notifTitle': 'Preferensi Notifikasi',
      'acc.set.notifOrder': 'Pembaruan Status Pesanan',
      'acc.set.notifOrderSub': 'Info pembayaran, perangkaian bunga, dan status kurir.',
      'acc.set.notifPromo': 'Promo & Koleksi Musiman',
      'acc.set.notifPromoSub': 'Penawaran kupon khusus dan rangkaian edisi terbatas.',
      'acc.set.notifReview': 'Pengingat Ulasan',
      'acc.set.notifReviewSub': 'Pengingat ringan setelah pesanan bunga diterima.',
      'acc.set.notifSaved': 'Preferensi notifikasi disimpan',
      'acc.sec.passTitle': 'Ubah Password',
      'acc.sec.curPass': 'Password Saat Ini',
      'acc.sec.newPass': 'Password Baru (min. 6 karakter)',
      'acc.sec.confPass': 'Konfirmasi Password Baru',
      'acc.sec.passMismatch': 'Konfirmasi password baru tidak cocok',
      'acc.sec.passSaved': 'Password berhasil diperbarui',
      'acc.sec.sessionsTitle': 'Sesi Login Aktif',
      'acc.sec.sessionsSub': 'Pantau perangkat yang sedang masuk ke akunmu.',
      'acc.sec.currentSession': 'Sesi Saat Ini',
      'acc.sec.sessionOpened': 'Masuk pada {date}',
      'acc.sec.sessionExpires': 'Berlaku s/d {date}',
      'acc.sec.revoke': 'Cabut Sesi',
      'acc.sec.revokeAll': 'Keluar Semua Perangkat Lain',
      'acc.sec.revoked': 'Sesi berhasil dicabut',
      'acc.sec.dangerTitle': 'Hapus Akun Permanen',
      'acc.sec.dangerDesc': 'Menghapus akun akan menghapus profil, buku alamat, keranjang, daftar favorit, dan seluruh sesi login secara permanen. Riwayat pesanan lama dan ulasan yang sudah dikirim akan tetap disimpan secara anonim untuk catatan toko. Penghapusan akun tidak dapat dilakukan jika masih ada pesanan aktif.',
      'acc.sec.activeBlock': 'Kamu masih memiliki {n} pesanan aktif. Selesaikan atau batalkan pesanan aktif terlebih dahulu sebelum menghapus akun.',
      'acc.sec.deleteBtn': 'Hapus Akun Saya',
      'acc.sec.deleteConfirmTitle': 'Konfirmasi Hapus Akun',
      'acc.sec.deleteConfirmWord': 'HAPUS',
      'acc.sec.deleteConfirmHint': 'Masukkan password akun dan ketik "{word}" untuk menghapus akun secara permanen.',
      'acc.sec.deleteTypeLabel': 'Ketik {word} untuk konfirmasi',
      'acc.sec.deleteWrongWord': 'Kata konfirmasi tidak sesuai',
      'acc.sec.deleted': 'Akun Anda telah dihapus permanen.',
    },
    en: {
      'acc.memberSince': 'Member since {date}',
      'acc.tab.overview': 'Overview',
      'acc.tab.orders': 'Orders ({n})',
      'acc.tab.wishlist': 'Wishlist & Bag ({n})',
      'acc.tab.reviews': 'Reviews ({n})',
      'acc.tab.addresses': 'Addresses ({n})',
      'acc.tab.settings': 'Settings & Personalization',
      'acc.tab.security': 'Security & Delete Account',
      'acc.kpi.spent': 'Total Spent',
      'acc.kpi.spentSub': '{n} valid orders',
      'acc.kpi.active': 'Active Orders',
      'acc.kpi.activeSub': '{n} awaiting payment',
      'acc.kpi.delivered': 'Completed Orders',
      'acc.kpi.deliveredSub': 'Out of {n} total orders',
      'acc.kpi.saved': 'Wishlist & Bag',
      'acc.kpi.savedSub': '{w} saved · {c} in bag',
      'acc.kpi.reviews': 'Reviews & Appreciation',
      'acc.kpi.reviewsSub': '{h} helpful votes',
      'acc.kpi.moment': 'Favorite Moment',
      'acc.kpi.momentSub': 'Based on your orders',
      'acc.kpi.noMoment': 'None yet',
      'acc.activeOrders': 'Track Active Orders',
      'acc.activityTitle': 'Recent Account Activity',
      'acc.act.all': 'All',
      'acc.act.order': 'Orders',
      'acc.act.review': 'Reviews',
      'acc.act.empty': 'No account activity yet.',
      'acc.act.orderDesc': 'Order {id} · {status}',
      'acc.act.reviewDesc': 'Reviewed {title}',
      'acc.act.accountDesc': 'BLOOM account created ({email})',
      'acc.wishPreview': 'Saved Favorite Flowers',
      'acc.ord.search': 'Search order ID, waybill, or recipient…',
      'acc.ord.all': 'All',
      'acc.ord.active': 'Active',
      'acc.ord.awaiting': 'Awaiting Payment',
      'acc.ord.delivered': 'Completed',
      'acc.ord.cancelled': 'Cancelled',
      'acc.ord.reorder': 'Order Again',
      'acc.ord.reordered': 'Order items added to your bag',
      'acc.ord.cancel': 'Cancel',
      'acc.ord.cancelTitle': 'Cancel this order?',
      'acc.ord.cancelBody': 'Product stock will be restored automatically and this order will be cancelled.',
      'acc.ord.cancelledMsg': 'Order cancelled',
      'acc.ord.empty': 'No matching orders found.',
      'acc.bagSummary': 'You have {n} items in your shopping bag',
      'acc.bagTotal': 'Current subtotal: {price}',
      'acc.openCart': 'Open Bag',
      'acc.goCheckout': 'Checkout',
      'acc.rev.emptyTitle': 'No reviews yet',
      'acc.rev.emptyText': 'Share your thoughts on floral arrangements you have ordered.',
      'acc.rev.verified': 'Verified Buyer',
      'acc.rev.helpful': '{n} found helpful',
      'acc.rev.editTitle': 'Edit Review',
      'acc.rev.rating': 'Rating',
      'acc.rev.titleId': 'Review Title',
      'acc.rev.textId': 'Review Comment',
      'acc.rev.saved': 'Review updated',
      'acc.rev.deleteTitle': 'Delete this review?',
      'acc.rev.deleteBody': 'Deleted reviews cannot be restored.',
      'acc.rev.deleted': 'Review deleted',
      'acc.addr.add': 'Add Address',
      'acc.addr.edit': 'Edit Address',
      'acc.addr.emptyTitle': 'Address book is empty',
      'acc.addr.emptyText': 'Save frequent recipient addresses for faster checkout.',
      'acc.addr.defaultBadge': 'Default Address',
      'acc.addr.setDefault': 'Set as Default',
      'acc.addr.label': 'Label (e.g. Home, Office)',
      'acc.addr.name': 'Recipient Name',
      'acc.addr.phone': 'Phone Number',
      'acc.addr.street': 'Full Address',
      'acc.addr.city': 'City',
      'acc.addr.postal': 'Postal Code',
      'acc.addr.saved': 'Address book updated',
      'acc.addr.deleteTitle': 'Delete this address?',
      'acc.addr.deleteBody': '"{label}" will be removed from your saved addresses.',
      'acc.set.profileTitle': 'Profile & Bio',
      'acc.set.bio': 'Bio / Personal Note',
      'acc.set.saveProfile': 'Save Profile',
      'acc.set.profileSaved': 'Profile updated successfully',
      'acc.set.avatarTitle': 'Avatar Personalization',
      'acc.set.avatarColor': 'Avatar Accent Color',
      'acc.set.avatarIcon': 'Avatar Icon',
      'acc.set.saveAvatar': 'Save Avatar',
      'acc.set.avatarSaved': 'Avatar saved successfully',
      'acc.set.avatarCustom': 'Custom avatar color',
      'acc.set.avatarDirty': 'Unsaved preview',
      'acc.set.themeTitle': 'Material You Theme & Language',
      'acc.set.themeDesc': 'Synced to your account so your preferred look stays consistent everywhere.',
      'acc.set.language': 'Display Language',
      'acc.set.notifTitle': 'Notification Preferences',
      'acc.set.notifOrder': 'Order Status Updates',
      'acc.set.notifOrderSub': 'Payment confirmations, florist crafting, and courier updates.',
      'acc.set.notifPromo': 'Promotions & Seasonal Drops',
      'acc.set.notifPromoSub': 'Special coupon codes and limited-edition bouquets.',
      'acc.set.notifReview': 'Review Reminders',
      'acc.set.notifReviewSub': 'Gentle reminders after your flowers arrive.',
      'acc.set.notifSaved': 'Notification preferences saved',
      'acc.sec.passTitle': 'Change Password',
      'acc.sec.curPass': 'Current Password',
      'acc.sec.newPass': 'New Password (min. 6 characters)',
      'acc.sec.confPass': 'Confirm New Password',
      'acc.sec.passMismatch': 'New password confirmation does not match',
      'acc.sec.passSaved': 'Password updated successfully',
      'acc.sec.sessionsTitle': 'Active Login Sessions',
      'acc.sec.sessionsSub': 'Monitor devices currently signed in to your account.',
      'acc.sec.currentSession': 'Current Session',
      'acc.sec.sessionOpened': 'Signed in {date}',
      'acc.sec.sessionExpires': 'Expires {date}',
      'acc.sec.revoke': 'Revoke',
      'acc.sec.revokeAll': 'Sign Out Other Devices',
      'acc.sec.revoked': 'Session revoked',
      'acc.sec.dangerTitle': 'Delete Account Permanently',
      'acc.sec.dangerDesc': 'Deleting your account permanently removes your profile, address book, bag, wishlist, and all login sessions. Past orders and submitted reviews are kept anonymized for store records. You cannot delete your account while active orders are in progress.',
      'acc.sec.activeBlock': 'You still have {n} active order(s). Please complete or cancel them before deleting your account.',
      'acc.sec.deleteBtn': 'Delete My Account',
      'acc.sec.deleteConfirmTitle': 'Confirm Account Deletion',
      'acc.sec.deleteConfirmWord': 'DELETE',
      'acc.sec.deleteConfirmHint': 'Enter your current password and type "{word}" to permanently delete your account.',
      'acc.sec.deleteTypeLabel': 'Type {word} to confirm',
      'acc.sec.deleteWrongWord': 'Confirmation text does not match',
      'acc.sec.deleted': 'Your account has been permanently deleted.',
    },
  });

  const AVATAR_COLORS = ['', '#A8546B', '#C2577F', '#7A5BA6', '#C06A45', '#5B7F5E', '#3F6E8C', '#455A64'];
  const AVATAR_ICONS = ['initial', 'local_florist', 'spa', 'eco', 'favorite', 'auto_awesome', 'sunny', 'pets'];
  const VALID_TABS = ['overview', 'orders', 'wishlist', 'reviews', 'addresses', 'settings', 'security'];

  const state = {
    tab: 'overview',
    data: null,
    actFilter: 'all',
    ordFilter: 'all',
    ordQ: '',
    avatarDraft: null,
    profileDraft: null,
  };

  function getSavedAvatar(user = state.data?.user) {
    const pref = user?.preferences || {};
    return { color: pref.avatarColor || '', icon: pref.avatarIcon || 'initial' };
  }

  function getAvatarDraft() {
    if (!state.avatarDraft) state.avatarDraft = getSavedAvatar();
    return state.avatarDraft;
  }

  function isAvatarDirty() {
    const saved = getSavedAvatar();
    const draft = getAvatarDraft();
    return draft.color !== saved.color || draft.icon !== saved.icon;
  }

  function captureProfileDraft() {
    const nameEl = document.getElementById('setName');
    const phoneEl = document.getElementById('setPhone');
    const bioEl = document.getElementById('setBio');
    if (!nameEl && !phoneEl && !bioEl) return;
    state.profileDraft = {
      name: nameEl ? nameEl.value : '',
      phone: phoneEl ? phoneEl.value : '',
      bio: bioEl ? bioEl.value : '',
    };
  }

  function updateAvatarCardInPlace() {
    const u = state.data?.user;
    if (!u) return;
    const draft = getAvatarDraft();
    const dirty = isAvatarDirty();
    const previewHost = document.getElementById('avatarPreviewHost');
    if (previewHost) {
      const previewUser = {
        ...u,
        name: state.profileDraft?.name?.trim() || document.getElementById('setName')?.value?.trim() || u.name,
        preferences: { ...(u.preferences || {}), avatarColor: draft.color, avatarIcon: draft.icon },
      };
      previewHost.innerHTML = ui.avatarHtml(previewUser, 'xl');
    }
    const dirtyEl = document.getElementById('avatarDirtyHint');
    if (dirtyEl) dirtyEl.hidden = !dirty;
    const codeEl = document.getElementById('avColorCode');
    if (codeEl) codeEl.textContent = draft.color || 'DEFAULT';
    const pickerEl = document.getElementById('avCustomColor');
    if (pickerEl && /^#[0-9A-Fa-f]{6}$/.test(draft.color)) pickerEl.value = draft.color;
    document.querySelectorAll('[data-av-color]').forEach((btn) => {
      btn.classList.toggle('selected', (btn.dataset.avColor || '') === draft.color);
    });
    document.querySelectorAll('[data-av-icon]').forEach((btn) => {
      btn.classList.toggle('selected', btn.dataset.avIcon === draft.icon);
    });
    const saveBtn = document.getElementById('saveAvatarBtn');
    if (saveBtn) saveBtn.disabled = !dirty;
  }

  function getTabFromUrl() {
    const p = ui.param('tab');
    return VALID_TABS.includes(p) ? p : 'overview';
  }

  function setTab(nextTab) {
    if (!VALID_TABS.includes(nextTab)) return;
    if (state.tab === 'settings' && nextTab !== 'settings') captureProfileDraft();
    state.tab = nextTab;
    try {
      const url = new URL(location.href);
      if (nextTab === 'overview') url.searchParams.delete('tab');
      else url.searchParams.set('tab', nextTab);
      history.replaceState(null, '', url);
    } catch (_) {}
    renderTabs();
    renderPanel();
  }

  async function refreshDashboard() {
    if (state.tab === 'settings') captureProfileDraft();
    state.data = await db.auth.dashboard();
    if (!state.avatarDraft || !isAvatarDirty()) {
      state.avatarDraft = getSavedAvatar(state.data.user);
    }
    renderHero();
    renderTabs();
    renderPanel();
  }

  function renderHero() {
    const u = state.data?.user || db.auth.current();
    const stats = state.data?.stats || {};
    const host = document.getElementById('accountProfileHero');
    if (!u || !host) return;
    const bio = u.preferences?.bio || '';
    const tier =
      u.role === 'admin'
        ? { icon: 'verified_user', label: 'Admin' }
        : (stats.deliveredOrders || 0) >= 3
          ? { icon: 'workspace_premium', label: 'Bloom Gold' }
          : { icon: 'local_florist', label: 'Bloom Member' };

    host.innerHTML = `
      <div class="acc-hero-card">
        <div class="acc-hero-user">
          ${ui.avatarHtml(u, 'xl')}
          <div class="acc-hero-meta">
            <div class="row row-wrap" style="gap:8px;align-items:center">
              <h1>${ui.esc(u.name)}</h1>
              <span class="pill primary"><span class="material-symbols-rounded">${tier.icon}</span>${ui.esc(tier.label)}</span>
            </div>
            <div class="body-medium muted">${ui.esc(u.email)}${u.phone ? ` · ${ui.esc(u.phone)}` : ''}</div>
            <div class="body-small muted">${t('acc.memberSince', { date: fmt.date(u.createdAt) })}${bio ? ` · <em>"${ui.esc(bio)}"</em>` : ''}</div>
          </div>
        </div>
        <div class="row row-wrap" style="gap:10px">
          ${u.role === 'admin' ? `<a href="admin.html" class="btn btn-outlined btn-sm" data-ripple><span class="material-symbols-rounded">dashboard</span><span>${t('nav.admin')}</span></a>` : ''}
          <button type="button" class="btn btn-tonal btn-sm" data-jump-tab="settings" data-ripple><span class="material-symbols-rounded">tune</span><span>${t('nav.settings')}</span></button>
          <a href="catalog.html" class="btn btn-filled btn-sm" data-ripple><span class="material-symbols-rounded">local_florist</span><span>${t('action.shopNow')}</span></a>
        </div>
      </div>`;
  }

  function renderTabs() {
    const d = state.data || {};
    const ordersCount = (d.orders || []).length;
    const wishBagCount = (d.stats?.wishlistCount || 0) + (d.stats?.cartCount || 0);
    const revCount = (d.reviews || []).length;
    const addrCount = (d.user?.addresses || []).length;

    const tabs = [
      { id: 'overview', icon: 'space_dashboard', label: t('acc.tab.overview') },
      { id: 'orders', icon: 'receipt_long', label: t('acc.tab.orders', { n: ordersCount }) },
      { id: 'wishlist', icon: 'favorite', label: t('acc.tab.wishlist', { n: wishBagCount }) },
      { id: 'reviews', icon: 'rate_review', label: t('acc.tab.reviews', { n: revCount }) },
      { id: 'addresses', icon: 'location_on', label: t('acc.tab.addresses', { n: addrCount }) },
      { id: 'settings', icon: 'tune', label: t('acc.tab.settings') },
      { id: 'security', icon: 'shield_person', label: t('acc.tab.security') },
    ];
    document.getElementById('accountTabs').innerHTML = tabs
      .map(
        (tb) => `
      <button type="button" class="acc-tab ${state.tab === tb.id ? 'active' : ''}" data-acc-tab="${tb.id}" data-ripple>
        <span class="material-symbols-rounded">${tb.icon}</span>
        <span>${ui.esc(tb.label)}</span>
      </button>`
      )
      .join('');
  }

  function renderOrderCard(o) {
    const trk = o.tracking || {};
    const delivMeta = db.DELIVERY.find((d) => d.id === o.delivery?.method) || db.DELIVERY[0];
    const isActive = ['paid', 'processing', 'shipped'].includes(o.status);
    return `<article class="card card-elevated stack order-card" style="gap:14px">
      <div class="row row-between row-wrap" style="gap:10px">
        <div>
          <div class="row row-wrap" style="gap:8px;align-items:center">
            <span class="title-medium">${ui.esc(o.id)}</span>
            ${trk.resi ? `<span class="body-small muted">· ${t('nav.track')}: <code>${ui.esc(trk.resi)}</code></span>` : ''}
          </div>
          <div class="body-small muted">${fmt.dateTime(o.createdAt)} · ${ui.esc(pick(delivMeta.label))}</div>
        </div>
        ${ui.statusPill(o.status)}
      </div>
      ${ui.orderItemList(o.items, { compact: true })}
      <div class="stack" style="gap:4px">
        ${o.recipient?.name ? `<div class="body-small muted"><strong>${ui.esc(o.recipient.name)}</strong>${o.recipient.city ? ` (${ui.esc(o.recipient.city)})` : ''}</div>` : ''}
        ${isActive && trk.displayEtaAt ? `<div class="body-small" style="color:var(--md-sys-color-primary)">ETA: ${fmt.dateTime(trk.displayEtaAt)}</div>` : ''}
        ${trk.currentNote ? `<div class="body-small muted">${ui.esc(pick(trk.currentNote))}</div>` : ''}
      </div>
      <hr class="divider" style="margin:0">
      <div class="row row-between row-wrap" style="gap:12px">
        <div class="body-medium"><span class="muted">${t('common.total')} (${t('pay.' + (o.payment?.method || 'bank'))}):</span> <strong style="color:var(--md-sys-color-primary)">${fmt.price(o.total)}</strong></div>
        <div class="row row-wrap" style="gap:8px">
          ${o.status === 'awaiting_payment' ? `<a href="payment.html?order=${encodeURIComponent(o.id)}" class="btn btn-filled btn-sm" data-ripple>${i18n.lang() === 'en' ? 'Pay Now' : 'Bayar Sekarang'}</a>` : ''}
          ${o.status === 'awaiting_payment' ? `<button type="button" class="btn btn-outlined btn-sm" data-cancel-order="${ui.esc(o.id)}" data-ripple>${t('acc.ord.cancel')}</button>` : ''}
          <button type="button" class="btn btn-text btn-sm" data-reorder="${ui.esc(o.id)}" data-ripple><span class="material-symbols-rounded">replay</span><span>${t('acc.ord.reorder')}</span></button>
          ${o.status !== 'awaiting_payment' ? `<a href="tracking.html?order=${encodeURIComponent(o.id)}" class="btn btn-tonal btn-sm" data-ripple>${t('nav.track')}</a>` : ''}
          ${['delivered', 'cancelled'].includes(o.status) ? `<button type="button" class="btn btn-text btn-sm" style="color:var(--md-sys-color-error)" data-delete-order="${ui.esc(o.id)}" data-ripple><span class="material-symbols-rounded">delete</span><span>${t('ord.deleteHistory')}</span></button>` : ''}
        </div>
      </div>
    </article>`;
  }

  function renderOverview(root) {
    const d = state.data;
    const s = d.stats;
    const orders = d.orders || [];
    const activeOrders = orders.filter((o) => ['awaiting_payment', 'paid', 'processing', 'shipped'].includes(o.status));
    const activity = (d.activity || []).filter((a) => state.actFilter === 'all' || a.type === state.actFilter);
    const wishProducts = db.wishlist.ids().map((id) => db.products.get(id)).filter(Boolean).slice(0, 4);

    const kpis = [
      { icon: 'payments', label: t('acc.kpi.spent'), val: fmt.price(s.totalSpent), sub: t('acc.kpi.spentSub', { n: s.totalOrders - s.cancelledOrders }) },
      { icon: 'local_shipping', label: t('acc.kpi.active'), val: s.activeOrders, sub: t('acc.kpi.activeSub', { n: s.awaitingPaymentOrders }) },
      { icon: 'check_circle', label: t('acc.kpi.delivered'), val: s.deliveredOrders, sub: t('acc.kpi.deliveredSub', { n: s.totalOrders }) },
      { icon: 'favorite', label: t('acc.kpi.saved'), val: s.wishlistCount + s.cartCount, sub: t('acc.kpi.savedSub', { w: s.wishlistCount, c: s.cartCount }) },
      { icon: 'star', label: t('acc.kpi.reviews'), val: s.reviewCount, sub: t('acc.kpi.reviewsSub', { h: s.helpfulReceived }) },
      { icon: 'auto_awesome', label: t('acc.kpi.moment'), val: s.favoriteFeeling ? t('feeling.' + s.favoriteFeeling) : t('acc.kpi.noMoment'), sub: t('acc.kpi.momentSub') },
    ];

    root.innerHTML = `
      <div class="stack tab-panel" style="gap:24px">
        <div class="kpi-grid">
          ${kpis
            .map(
              (k) => `<div class="card card-elevated kpi-card">
                <div class="kpi-top">
                  <span class="label-large muted">${ui.esc(k.label)}</span>
                  <span class="kpi-icon"><span class="material-symbols-rounded">${k.icon}</span></span>
                </div>
                <div class="headline-small">${ui.esc(k.val)}</div>
                <div class="body-small muted">${ui.esc(k.sub)}</div>
              </div>`
            )
            .join('')}
        </div>

        <div class="acc-split">
          <div class="stack" style="gap:16px">
            <div class="row row-between">
              <h2 class="title-large">${t('acc.activeOrders')}</h2>
              <button type="button" class="btn btn-text btn-sm" data-jump-tab="orders">${t('action.viewAll')}</button>
            </div>
            ${
              activeOrders.length
                ? activeOrders.slice(0, 3).map(renderOrderCard).join('')
                : `<div class="card card-outlined stack" style="gap:10px;align-items:flex-start">
                    <div class="row" style="gap:10px"><span class="material-symbols-rounded" style="color:var(--md-sys-color-primary)">local_florist</span><strong>${i18n.lang() === 'en' ? 'No active orders right now' : 'Tidak ada pesanan aktif saat ini'}</strong></div>
                    <p class="body-medium muted">${i18n.lang() === 'en' ? 'Ready to send fresh blooms today?' : 'Ingin mengirim rangkaian bunga segar hari ini?'}</p>
                    <a href="catalog.html" class="btn btn-tonal btn-sm">${t('action.shopNow')}</a>
                  </div>`
            }
          </div>

          <div class="card card-elevated stack" style="gap:14px">
            <div class="row row-between row-wrap" style="gap:8px">
              <h2 class="title-large">${t('acc.activityTitle')}</h2>
              <div class="chip-row">
                ${['all', 'order', 'review']
                  .map(
                    (f) => `<button type="button" class="chip ${state.actFilter === f ? 'selected' : ''}" data-act-filter="${f}">${t('acc.act.' + f)}</button>`
                  )
                  .join('')}
              </div>
            </div>
            ${
              activity.length
                ? `<div class="activity-list">${activity
                    .slice(0, 12)
                    .map((a) => {
                      const icon = a.type === 'order' ? 'receipt_long' : a.type === 'review' ? 'rate_review' : 'person_check';
                      const desc =
                        a.type === 'order'
                          ? t('acc.act.orderDesc', { id: a.orderId, status: t('status.' + a.status) })
                          : a.type === 'review'
                            ? t('acc.act.reviewDesc', { title: a.title })
                            : t('acc.act.accountDesc', { email: a.title });
                      const href = a.type === 'order' ? `tracking.html?order=${encodeURIComponent(a.orderId)}` : a.type === 'review' ? `product.html?id=${encodeURIComponent(a.productId)}` : '#';
                      return `<div class="activity-item">
                        <span class="activity-dot ${a.type}"><span class="material-symbols-rounded" style="font-size:18px">${icon}</span></span>
                        <div style="min-width:0">
                          <div class="body-medium">${href !== '#' ? `<a href="${href}" style="text-decoration:none;color:inherit;font-weight:600">${ui.esc(desc)}</a>` : ui.esc(desc)}</div>
                          <div class="body-small muted">${fmt.dateTime(a.at)}${a.amount ? ` · ${fmt.price(a.amount)}` : ''}</div>
                        </div>
                        <span class="body-small muted">${fmt.relative(a.at)}</span>
                      </div>`;
                    })
                    .join('')}</div>`
                : `<p class="body-medium muted">${t('acc.act.empty')}</p>`
            }
          </div>
        </div>

        ${
          wishProducts.length
            ? `<div class="stack" style="gap:14px">
                <div class="row row-between">
                  <h2 class="title-large">${t('acc.wishPreview')}</h2>
                  <button type="button" class="btn btn-text btn-sm" data-jump-tab="wishlist">${t('action.viewAll')}</button>
                </div>
                <div class="product-grid">${wishProducts.map((p, i) => ui.productCard(p, { i })).join('')}</div>
              </div>`
            : ''
        }
      </div>`;
  }

  function renderOrdersTab(root) {
    const orders = state.data.orders || [];
    const q = state.ordQ.trim().toLowerCase();
    const filtered = orders.filter((o) => {
      if (state.ordFilter === 'active' && !['paid', 'processing', 'shipped'].includes(o.status)) return false;
      if (state.ordFilter === 'awaiting' && o.status !== 'awaiting_payment') return false;
      if (state.ordFilter === 'delivered' && o.status !== 'delivered') return false;
      if (state.ordFilter === 'cancelled' && !['cancelled', 'expired'].includes(o.status)) return false;
      if (!q) return true;
      const hay = `${o.id} ${o.tracking?.resi || ''} ${o.recipient?.name || ''} ${o.recipient?.city || ''}`.toLowerCase();
      return hay.includes(q);
    });

    root.innerHTML = `
      <div class="stack tab-panel" style="gap:16px">
        <div class="acc-toolbar">
          <div class="field grow" style="min-width:220px;--field-bg:var(--md-sys-color-surface)">
            <div class="field-box"><input id="accOrdSearch" value="${ui.esc(state.ordQ)}" placeholder=" "><label for="accOrdSearch">${t('acc.ord.search')}</label></div>
          </div>
          <div class="chip-row">
            ${[
              ['all', 'acc.ord.all'],
              ['active', 'acc.ord.active'],
              ['awaiting', 'acc.ord.awaiting'],
              ['delivered', 'acc.ord.delivered'],
              ['cancelled', 'acc.ord.cancelled'],
            ]
              .map(([id, key]) => `<button type="button" class="chip ${state.ordFilter === id ? 'selected' : ''}" data-ord-filter="${id}">${t(key)}</button>`)
              .join('')}
          </div>
        </div>
        ${
          filtered.length
            ? `<div class="stack" style="gap:16px">${filtered.map(renderOrderCard).join('')}</div>`
            : ui.empty({ icon: 'receipt_long', title: t('acc.ord.empty'), cta: { href: 'catalog.html', label: t('action.shopNow'), icon: 'local_florist' } })
        }
      </div>`;
  }

  function renderWishlistTab(root) {
    const wishProducts = db.wishlist.ids().map((id) => db.products.get(id)).filter(Boolean);
    const bagLines = db.cart.detailed();
    const bagCount = db.cart.count();
    const bagSum = db.cart.summary();

    root.innerHTML = `
      <div class="stack tab-panel" style="gap:20px">
        <div class="card card-primary row row-between row-wrap" style="gap:16px">
          <div>
            <div class="title-medium">${t('acc.bagSummary', { n: bagCount })}</div>
            <div class="body-medium" style="opacity:0.86">${t('acc.bagTotal', { price: fmt.price(bagSum.subtotal) })}</div>
          </div>
          <div class="row row-wrap" style="gap:8px">
            <a href="cart.html" class="btn btn-tonal btn-sm" data-ripple>${t('acc.openCart')}</a>
            ${bagLines.length ? `<a href="checkout.html" class="btn btn-filled btn-sm" data-ripple>${t('acc.goCheckout')}</a>` : ''}
          </div>
        </div>
        ${
          wishProducts.length
            ? `<div class="product-grid">${wishProducts.map((p, i) => ui.productCard(p, { i })).join('')}</div>`
            : ui.empty({ icon: 'favorite', title: i18n.lang() === 'en' ? 'No favorite flowers yet' : 'Belum ada bunga favorit', cta: { href: 'catalog.html', label: t('action.shopNow'), icon: 'local_florist' } })
        }
      </div>`;
  }

  function renderReviewsTab(root) {
    const list = state.data.reviews || [];
    if (!list.length) {
      root.innerHTML = `<div class="tab-panel">${ui.empty({ icon: 'rate_review', title: t('acc.rev.emptyTitle'), text: t('acc.rev.emptyText'), cta: { href: 'catalog.html', label: t('action.shopNow'), icon: 'local_florist' } })}</div>`;
      return;
    }
    root.innerHTML = `
      <div class="stack tab-panel" style="gap:14px">
        ${list
          .map((r) => {
            const p = db.products.get(r.productId) || { id: r.productId, name: r.productName || { id: r.productId, en: r.productId }, image: r.productImage || '', hue: [345, 20], petals: 6, type: 'bouquet' };
            return `<article class="card card-elevated stack" style="gap:12px">
              <div class="row row-between row-wrap" style="gap:12px">
                <a href="product.html?id=${encodeURIComponent(p.id)}" class="row" style="gap:12px;text-decoration:none;color:inherit">
                  <span class="order-item-thumb" style="width:52px;height:52px">${ui.productImage(p, { cls: 'square' })}</span>
                  <div>
                    <div class="title-medium">${ui.esc(pick(p.name))}</div>
                    <div class="row" style="gap:8px">${ui.stars(r.rating)} <span class="body-small muted">${fmt.date(r.createdAt)}</span></div>
                  </div>
                </a>
                <div class="row row-wrap" style="gap:8px">
                  ${r.verified ? `<span class="pill success"><span class="material-symbols-rounded">verified</span>${t('acc.rev.verified')}</span>` : ''}
                  <button type="button" class="btn btn-outlined btn-sm" data-edit-review="${ui.esc(r.id)}" data-ripple><span class="material-symbols-rounded">edit</span><span>${t('action.edit')}</span></button>
                  <button type="button" class="btn btn-text btn-sm" style="color:var(--md-sys-color-error)" data-del-review="${ui.esc(r.id)}" data-ripple><span class="material-symbols-rounded">delete</span><span>${t('action.delete')}</span></button>
                </div>
              </div>
              <div>
                <div class="title-small">${ui.esc(pick(r.title))}</div>
                <p class="body-medium muted" style="margin-top:4px">${ui.esc(pick(r.text))}</p>
              </div>
              <div class="body-small muted">${t('acc.rev.helpful', { n: r.helpful || 0 })}</div>
            </article>`;
          })
          .join('')}
      </div>`;
  }

  function renderAddressesTab(root) {
    const addrs = state.data.user.addresses || [];
    root.innerHTML = `
      <div class="stack tab-panel" style="gap:16px">
        <div class="row row-between row-wrap" style="gap:10px">
          <h2 class="title-large">${t('acc.tab.addresses', { n: addrs.length })}</h2>
          <button type="button" class="btn btn-filled btn-sm" data-add-address data-ripple><span class="material-symbols-rounded">add_location_alt</span><span>${t('acc.addr.add')}</span></button>
        </div>
        ${
          addrs.length
            ? `<div class="acc-two">${addrs
                .map(
                  (a) => `<article class="card card-elevated addr-card ${a.isDefault ? 'is-default' : ''}">
                    <div class="row row-between row-wrap" style="gap:8px">
                      <div class="row" style="gap:8px">
                        <span class="material-symbols-rounded" style="color:var(--md-sys-color-primary)">location_on</span>
                        <span class="title-medium">${ui.esc(a.label || 'Alamat')}</span>
                      </div>
                      ${a.isDefault ? `<span class="pill primary">${t('acc.addr.defaultBadge')}</span>` : ''}
                    </div>
                    <div class="stack" style="gap:2px">
                      <strong>${ui.esc(a.name)}</strong>
                      <span class="body-small muted">${ui.esc(a.phone)}</span>
                      <span class="body-medium">${ui.esc(a.address)}</span>
                      <span class="body-small muted">${ui.esc(a.city)} ${ui.esc(a.postal)}</span>
                    </div>
                    <div class="row row-wrap" style="gap:8px;margin-top:auto;padding-top:8px">
                      ${!a.isDefault ? `<button type="button" class="btn btn-tonal btn-sm" data-default-addr="${ui.esc(a.id)}">${t('acc.addr.setDefault')}</button>` : ''}
                      <button type="button" class="btn btn-outlined btn-sm" data-edit-addr="${ui.esc(a.id)}">${t('action.edit')}</button>
                      <button type="button" class="btn btn-text btn-sm" style="color:var(--md-sys-color-error)" data-del-addr="${ui.esc(a.id)}">${t('action.delete')}</button>
                    </div>
                  </article>`
                )
                .join('')}</div>`
            : ui.empty({ icon: 'location_off', title: t('acc.addr.emptyTitle'), text: t('acc.addr.emptyText') })
        }
      </div>`;
  }

  function renderSettingsTab(root) {
    const u = state.data.user;
    const pref = u.preferences || {};
    const localPrefs = B.store.get('prefs', {}) || {};
    const seed = (pref.seed || localPrefs.seed || M3ColorEngine.DEFAULT_SEED).toUpperCase();
    const mode = pref.mode || localPrefs.mode || 'light';
    const lang = pref.lang || i18n.lang();
    const avDraft = getAvatarDraft();
    const avatarColor = avDraft.color;
    const avatarIcon = avDraft.icon;
    const customAvatarHex = /^#[0-9A-Fa-f]{6}$/.test(avatarColor) ? avatarColor : seed;
    const avDirty = isAvatarDirty();
    const notif = pref.notifications || {};

    const pDraft = state.profileDraft;
    const nameVal = pDraft ? pDraft.name : u.name;
    const phoneVal = pDraft ? pDraft.phone : (u.phone || '');
    const bioVal = pDraft ? pDraft.bio : (pref.bio || '');
    const previewUser = {
      ...u,
      preferences: { ...pref, avatarColor, avatarIcon },
    };

    root.innerHTML = `
      <div class="acc-two tab-panel">
        <form id="profileForm" class="card card-elevated stack" style="gap:16px;--field-bg:var(--md-sys-color-surface-container-low)">
          <h2 class="title-large">${t('acc.set.profileTitle')}</h2>
          <div class="field"><div class="field-box"><input id="setName" type="text" required minlength="1" maxlength="100" autocomplete="name" value="${ui.esc(nameVal)}" placeholder=" "><label for="setName">${t('auth.name')}</label></div></div>
          <div class="field"><div class="field-box"><input id="setEmail" type="email" disabled value="${ui.esc(u.email)}" placeholder=" "><label for="setEmail">${t('auth.email')}</label></div></div>
          <div class="field"><div class="field-box"><input id="setPhone" type="tel" inputmode="tel" maxlength="30" pattern="[0-9+\\-\\s()]{4,30}" data-input-kind="phone" autocomplete="tel" value="${ui.esc(phoneVal)}" placeholder=" "><label for="setPhone">${t('auth.phone')}</label></div></div>
          <div class="field"><div class="field-box"><textarea id="setBio" maxlength="240" placeholder=" ">${ui.esc(bioVal)}</textarea><label for="setBio">${t('acc.set.bio')}</label></div><div class="support" id="setBioCount" style="text-align:right">${bioVal.length}/240</div></div>
          <button type="submit" class="btn btn-filled" data-ripple><span class="material-symbols-rounded">save</span><span>${t('acc.set.saveProfile')}</span></button>
        </form>

        <div class="card card-elevated stack" style="gap:16px">
          <div class="row row-between row-wrap" style="gap:8px">
            <h2 class="title-large">${t('acc.set.avatarTitle')}</h2>
            <span class="pill tertiary" id="avatarDirtyHint" ${avDirty ? '' : 'hidden'}>${t('acc.set.avatarDirty')}</span>
          </div>
          <div class="row" style="gap:16px">
            <div id="avatarPreviewHost">${ui.avatarHtml(previewUser, 'xl')}</div>
            <div class="stack" style="gap:4px">
              <strong id="avatarPreviewName">${ui.esc(u.name)}</strong>
              <span class="body-small muted">${ui.esc(u.email)}</span>
            </div>
          </div>
          <div class="stack" style="gap:8px">
            <span class="label-large">${t('acc.set.avatarColor')}</span>
            <div class="avatar-picker-colors">
              ${AVATAR_COLORS.map((c) => {
                const isSel = c === avatarColor;
                const bg = c || 'var(--md-sys-color-tertiary-container)';
                return `<button type="button" class="avatar-swatch ${isSel ? 'selected' : ''}" data-av-color="${c}" style="background:${bg}" aria-label="${c || 'Default'}"></button>`;
              }).join('')}
            </div>
            <label class="custom-seed" style="margin-top:6px;margin-bottom:0">
              <input type="color" value="${customAvatarHex}" id="avCustomColor">
              <span>${t('acc.set.avatarCustom')}</span>
              <code style="margin-inline-start:auto" class="label-medium" id="avColorCode">${avatarColor || 'DEFAULT'}</code>
            </label>
          </div>
          <div class="stack" style="gap:8px">
            <span class="label-large">${t('acc.set.avatarIcon')}</span>
            <div class="avatar-icon-grid">
              ${AVATAR_ICONS.map((ic) => `
                <button type="button" class="avatar-icon-btn ${ic === avatarIcon ? 'selected' : ''}" data-av-icon="${ic}" title="${ic}">
                  ${ic === 'initial' ? `<strong>${ui.esc((u.name || '?').charAt(0))}</strong>` : `<span class="material-symbols-rounded">${ic}</span>`}
                </button>`).join('')}
            </div>
          </div>
          <button type="button" class="btn btn-filled" id="saveAvatarBtn" ${avDirty ? '' : 'disabled'} data-ripple>
            <span class="material-symbols-rounded">save</span>
            <span>${t('acc.set.saveAvatar')}</span>
          </button>
        </div>

        <div class="card card-elevated stack" style="gap:16px">
          <div>
            <h2 class="title-large">${t('acc.set.themeTitle')}</h2>
            <p class="body-small muted" style="margin-top:4px">${t('acc.set.themeDesc')}</p>
          </div>
          <div class="seed-grid">
            ${ui.SEEDS.map((s) => `<button type="button" class="seed-dot ${s.hex === seed ? 'selected' : ''}" style="--dot:${s.hex}" data-set-seed="${s.hex}" title="${s.name}"></button>`).join('')}
          </div>
          <label class="custom-seed" style="margin-bottom:0">
            <input type="color" value="${seed}" id="setCustomSeed">
            <span>${t('theme.custom')}</span>
            <code style="margin-inline-start:auto" class="label-medium" id="setSeedCode">${seed}</code>
          </label>
          <div class="stack" style="gap:8px">
            <span class="label-large">${t('theme.mode')}</span>
            <div class="segmented block">
              ${['light', 'dark', 'system'].map((m) => `<button type="button" class="${m === mode ? 'selected' : ''}" data-set-mode="${m}"><span class="material-symbols-rounded">check</span>${t('theme.' + m)}</button>`).join('')}
            </div>
          </div>
          <div class="stack" style="gap:8px">
            <span class="label-large">${t('acc.set.language')}</span>
            <div class="segmented block">
              ${[
                ['id', 'Bahasa Indonesia'],
                ['en', 'English'],
              ]
                .map(([l, label]) => `<button type="button" class="${l === lang ? 'selected' : ''}" data-set-acc-lang="${l}"><span class="material-symbols-rounded">check</span>${label}</button>`)
                .join('')}
            </div>
          </div>
        </div>

        <div class="card card-elevated stack" style="gap:12px">
          <h2 class="title-large">${t('acc.set.notifTitle')}</h2>
          <label class="notif-row">
            <div><div class="title-small">${t('acc.set.notifOrder')}</div><div class="body-small muted">${t('acc.set.notifOrderSub')}</div></div>
            <input type="checkbox" class="switch" data-notif="orderUpdates" ${notif.orderUpdates !== false ? 'checked' : ''}>
          </label>
          <label class="notif-row">
            <div><div class="title-small">${t('acc.set.notifPromo')}</div><div class="body-small muted">${t('acc.set.notifPromoSub')}</div></div>
            <input type="checkbox" class="switch" data-notif="promoEmails" ${notif.promoEmails === true ? 'checked' : ''}>
          </label>
          <label class="notif-row">
            <div><div class="title-small">${t('acc.set.notifReview')}</div><div class="body-small muted">${t('acc.set.notifReviewSub')}</div></div>
            <input type="checkbox" class="switch" data-notif="reviewReminders" ${notif.reviewReminders !== false ? 'checked' : ''}>
          </label>
        </div>
      </div>`;
  }

  function renderSecurityTab(root) {
    const sessions = state.data.sessions || [];
    const activeOrdersCount = state.data.stats?.activeOrders || 0;
    const otherSessionsCount = sessions.filter((s) => !s.isCurrent).length;

    root.innerHTML = `
      <div class="stack tab-panel" style="gap:20px">
        <div class="acc-two">
          <form id="passwordForm" class="card card-elevated stack" style="gap:16px;--field-bg:var(--md-sys-color-surface-container-low)">
            <h2 class="title-large">${t('acc.sec.passTitle')}</h2>
            <div class="field has-trail"><div class="field-box"><input id="secCurPass" type="password" required maxlength="128" autocomplete="current-password" placeholder=" "><label for="secCurPass">${t('acc.sec.curPass')}</label><button type="button" class="icon-btn sm trail" data-toggle-pass aria-label="${ui.esc(t('auth.showPass'))}" aria-pressed="false"><span class="material-symbols-rounded">visibility</span></button></div></div>
            <div class="field has-trail"><div class="field-box"><input id="secNewPass" type="password" minlength="6" maxlength="128" required autocomplete="new-password" placeholder=" "><label for="secNewPass">${t('acc.sec.newPass')}</label><button type="button" class="icon-btn sm trail" data-toggle-pass aria-label="${ui.esc(t('auth.showPass'))}" aria-pressed="false"><span class="material-symbols-rounded">visibility</span></button></div></div>
            <div class="field has-trail"><div class="field-box"><input id="secConfPass" type="password" minlength="6" maxlength="128" required autocomplete="new-password" placeholder=" "><label for="secConfPass">${t('acc.sec.confPass')}</label><button type="button" class="icon-btn sm trail" data-toggle-pass aria-label="${ui.esc(t('auth.showPass'))}" aria-pressed="false"><span class="material-symbols-rounded">visibility</span></button></div></div>
            <button type="submit" class="btn btn-filled" data-ripple><span class="material-symbols-rounded">lock_reset</span><span>${t('acc.sec.passTitle')}</span></button>
          </form>

          <div class="card card-elevated stack" style="gap:14px">
            <div class="row row-between row-wrap" style="gap:8px">
              <div>
                <h2 class="title-large">${t('acc.sec.sessionsTitle')}</h2>
                <p class="body-small muted">${t('acc.sec.sessionsSub')}</p>
              </div>
              ${otherSessionsCount ? `<button type="button" class="btn btn-tonal btn-sm" data-revoke-others>${t('acc.sec.revokeAll')}</button>` : ''}
            </div>
            <div class="stack" style="gap:8px">
              ${sessions
                .map(
                  (s) => `<div class="session-row">
                    <div>
                      <div class="row" style="gap:8px">
                        <span class="material-symbols-rounded" style="font-size:20px;color:var(--md-sys-color-primary)">devices</span>
                        <strong>${s.isCurrent ? t('acc.sec.currentSession') : ui.esc(s.id)}</strong>
                        ${s.isCurrent ? `<span class="pill success">${t('acc.sec.currentSession')}</span>` : ''}
                      </div>
                      <div class="body-small muted">${t('acc.sec.sessionOpened', { date: fmt.dateTime(s.createdAt) })} · ${t('acc.sec.sessionExpires', { date: fmt.date(s.expiresAt) })}</div>
                    </div>
                    ${!s.isCurrent ? `<button type="button" class="btn btn-outlined btn-sm" data-revoke-session="${ui.esc(s.id)}">${t('acc.sec.revoke')}</button>` : ''}
                  </div>`
                )
                .join('')}
            </div>
          </div>
        </div>

        <div class="card danger-zone stack" style="gap:12px;align-items:flex-start">
          <div class="row" style="gap:10px;color:var(--md-sys-color-error)">
            <span class="material-symbols-rounded">warning</span>
            <h2 class="title-large">${t('acc.sec.dangerTitle')}</h2>
          </div>
          <p class="body-medium">${t('acc.sec.dangerDesc')}</p>
          ${
            activeOrdersCount > 0
              ? `<div class="pill error"><span class="material-symbols-rounded">block</span><span>${t('acc.sec.activeBlock', { n: activeOrdersCount })}</span></div>`
              : ''
          }
          <button type="button" class="btn btn-danger" id="deleteAccountBtn" ${activeOrdersCount > 0 ? 'disabled' : ''} data-ripple>
            <span class="material-symbols-rounded">delete_forever</span>
            <span>${t('acc.sec.deleteBtn')}</span>
          </button>
        </div>
      </div>`;
  }

  function renderPanel() {
    const root = document.getElementById('accountPanelRoot');
    if (!root || !state.data) return;
    if (state.tab === 'overview') renderOverview(root);
    else if (state.tab === 'orders') renderOrdersTab(root);
    else if (state.tab === 'wishlist') renderWishlistTab(root);
    else if (state.tab === 'reviews') renderReviewsTab(root);
    else if (state.tab === 'addresses') renderAddressesTab(root);
    else if (state.tab === 'settings') renderSettingsTab(root);
    else if (state.tab === 'security') renderSecurityTab(root);
  }

  async function openAddressDialog(existing = null) {
    const a = existing || { label: '', name: state.data.user.name, phone: state.data.user.phone || '', address: '', city: '', postal: '', isDefault: (state.data.user.addresses || []).length === 0 };
    await ui.dialog({
      title: existing ? t('acc.addr.edit') : t('acc.addr.add'),
      icon: 'location_on',
      body: `<form id="addrDlgForm" class="form-grid" style="--field-bg:var(--md-sys-color-surface-container-high)">
        <div class="field span-2"><div class="field-box"><input id="dlgAddrLabel" type="text" required maxlength="40" value="${ui.esc(a.label)}" placeholder=" "><label for="dlgAddrLabel">${t('acc.addr.label')}</label></div></div>
        <div class="field"><div class="field-box"><input id="dlgAddrName" type="text" required maxlength="100" autocomplete="name" value="${ui.esc(a.name)}" placeholder=" "><label for="dlgAddrName">${t('acc.addr.name')}</label></div></div>
        <div class="field"><div class="field-box"><input id="dlgAddrPhone" type="tel" inputmode="tel" required maxlength="30" pattern="[0-9+\\-\\s()]{4,30}" data-input-kind="phone" autocomplete="tel" value="${ui.esc(a.phone)}" placeholder=" "><label for="dlgAddrPhone">${t('acc.addr.phone')}</label></div></div>
        <div class="field span-2"><div class="field-box"><input id="dlgAddrStreet" type="text" required maxlength="300" autocomplete="street-address" value="${ui.esc(a.address)}" placeholder=" "><label for="dlgAddrStreet">${t('acc.addr.street')}</label></div></div>
        <div class="field"><div class="field-box"><input id="dlgAddrCity" type="text" required maxlength="100" value="${ui.esc(a.city)}" placeholder=" "><label for="dlgAddrCity">${t('acc.addr.city')}</label></div></div>
        <div class="field"><div class="field-box"><input id="dlgAddrPostal" type="text" inputmode="numeric" required maxlength="10" pattern="[0-9]{4,10}" data-input-kind="digits" autocomplete="postal-code" value="${ui.esc(a.postal)}" placeholder=" "><label for="dlgAddrPostal">${t('acc.addr.postal')}</label></div></div>
        <label class="check-row span-2"><input type="checkbox" class="checkbox" id="dlgAddrDef" ${a.isDefault ? 'checked' : ''}><span>${t('acc.addr.defaultBadge')}</span></label>
      </form>`,
      actions: [
        { label: t('action.cancel'), value: false },
        {
          label: t('action.save'),
          variant: 'filled',
          onClick: async (dlg) => {
            const form = dlg.querySelector('#addrDlgForm');
            if (!form.reportValidity()) return false;
            const entry = {
              ...(existing ? { id: existing.id } : {}),
              label: dlg.querySelector('#dlgAddrLabel').value.trim(),
              name: dlg.querySelector('#dlgAddrName').value.trim(),
              phone: dlg.querySelector('#dlgAddrPhone').value.trim(),
              address: dlg.querySelector('#dlgAddrStreet').value.trim(),
              city: dlg.querySelector('#dlgAddrCity').value.trim(),
              postal: dlg.querySelector('#dlgAddrPostal').value.trim(),
              isDefault: dlg.querySelector('#dlgAddrDef').checked,
            };
            const list = (state.data.user.addresses || []).map((item) =>
              entry.isDefault ? { ...item, isDefault: false } : { ...item }
            );
            if (existing) {
              const idx = list.findIndex((x) => x.id === existing.id);
              if (idx >= 0) list[idx] = entry;
            } else {
              list.push(entry);
            }
            const user = await db.auth.update({ addresses: list });
            state.data.user = user;
            ui.snackbar(t('acc.addr.saved'), { icon: 'location_on' });
            renderTabs();
            renderPanel();
          },
        },
      ],
    });
  }

  async function openEditReviewDialog(r) {
    await ui.dialog({
      title: t('acc.rev.editTitle'),
      icon: 'rate_review',
      body: `<form id="revDlgForm" class="stack" style="gap:14px;--field-bg:var(--md-sys-color-surface-container-high)">
        <div class="field"><div class="field-box has-select">
          <select id="dlgRevRating">
            ${[5, 4, 3, 2, 1].map((n) => `<option value="${n}" ${n === r.rating ? 'selected' : ''}>${n} ★</option>`).join('')}
          </select>
          <label for="dlgRevRating">${t('acc.rev.rating')}</label>
        </div></div>
        <div class="field"><div class="field-box"><input id="dlgRevTitle" type="text" required maxlength="160" value="${ui.esc(pick(r.title))}" placeholder=" "><label for="dlgRevTitle">${t('acc.rev.titleId')}</label></div></div>
        <div class="field"><div class="field-box"><textarea id="dlgRevText" required maxlength="1000" placeholder=" ">${ui.esc(pick(r.text))}</textarea><label for="dlgRevText">${t('acc.rev.textId')}</label></div></div>
      </form>`,
      actions: [
        { label: t('action.cancel'), value: false },
        {
          label: t('action.save'),
          variant: 'filled',
          onClick: async (dlg) => {
            const form = dlg.querySelector('#revDlgForm');
            if (!form.reportValidity()) return false;
            const titleVal = dlg.querySelector('#dlgRevTitle').value.trim();
            const textVal = dlg.querySelector('#dlgRevText').value.trim();
            const rating = Number(dlg.querySelector('#dlgRevRating').value);
            await db.reviews.update(r.id, {
              rating,
              title: { id: titleVal, en: titleVal },
              text: { id: textVal, en: textVal },
            });
            ui.snackbar(t('acc.rev.saved'), { icon: 'check_circle' });
            await refreshDashboard();
          },
        },
      ],
    });
  }

  async function openDeleteAccountDialog() {
    const word = t('acc.sec.deleteConfirmWord');
    await ui.dialog({
      title: t('acc.sec.deleteConfirmTitle'),
      icon: 'delete_forever',
      size: 'sm',
      body: `<form id="delAccForm" class="stack" style="gap:14px;--field-bg:var(--md-sys-color-surface-container-high)">
        <p>${ui.esc(t('acc.sec.deleteConfirmHint', { word }))}</p>
        <div class="field has-trail"><div class="field-box"><input id="delAccPass" type="password" required maxlength="128" autocomplete="current-password" placeholder=" "><label for="delAccPass">${t('acc.sec.curPass')}</label><button type="button" class="icon-btn sm trail" data-toggle-pass aria-label="${ui.esc(t('auth.showPass'))}" aria-pressed="false"><span class="material-symbols-rounded">visibility</span></button></div></div>
        <div class="field"><div class="field-box"><input id="delAccWord" required placeholder=" "><label for="delAccWord">${ui.esc(t('acc.sec.deleteTypeLabel', { word }))}</label></div></div>
      </form>`,
      actions: [
        { label: t('action.cancel'), value: false },
        {
          label: t('acc.sec.deleteBtn'),
          variant: 'danger',
          onClick: async (dlg) => {
            const form = dlg.querySelector('#delAccForm');
            if (!form.reportValidity()) return false;
            const pass = dlg.querySelector('#delAccPass').value;
            const typed = dlg.querySelector('#delAccWord').value.trim().toUpperCase();
            if (typed !== word) {
              ui.snackbar(t('acc.sec.deleteWrongWord'), { icon: 'error' });
              return false;
            }
            try {
              await db.auth.deleteAccount(pass);
              ui.snackbar(t('acc.sec.deleted'), { icon: 'check_circle' });
              setTimeout(() => ui.navigate('index.html'), 700);
            } catch (err) {
              ui.snackbar(err.message || t('common.error'), { icon: 'error' });
              return false;
            }
          },
        },
      ],
    });
  }

  function wireEvents() {
    document.getElementById('accountTabs').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-acc-tab]');
      if (btn) setTab(btn.dataset.accTab);
    });

    document.addEventListener('click', async (e) => {
      const q = (s) => e.target.closest(s);
      let el;
      if ((el = q('[data-jump-tab]'))) return setTab(el.dataset.jumpTab);
      if ((el = q('[data-act-filter]'))) { state.actFilter = el.dataset.actFilter; renderPanel(); return; }
      if ((el = q('[data-ord-filter]'))) { state.ordFilter = el.dataset.ordFilter; renderPanel(); return; }
      if ((el = q('[data-reorder]'))) {
        const o = (state.data.orders || []).find((x) => x.id === el.dataset.reorder);
        if (!o) return;
        for (const it of o.items || []) {
          if (it.productId) await db.cart.add(it.productId, { size: it.size || 'm', qty: it.qty || 1, note: it.note || '' });
        }
        ui.snackbar(t('acc.ord.reordered'), { icon: 'shopping_bag', action: t('cart.view'), onAction: () => ui.navigate('cart.html') });
        await refreshDashboard();
        return;
      }
      if ((el = q('[data-cancel-order]'))) {
        const ok = await ui.confirm({ title: t('acc.ord.cancelTitle'), body: t('acc.ord.cancelBody'), okLabel: t('acc.ord.cancel'), danger: true });
        if (!ok) return;
        try {
          await db.orders.cancel(el.dataset.cancelOrder);
          ui.snackbar(t('acc.ord.cancelledMsg'), { icon: 'cancel' });
          await refreshDashboard();
        } catch (err) {
          ui.snackbar(err.message, { icon: 'error' });
        }
        return;
      }
      if ((el = q('[data-delete-order]'))) {
        const ordId = el.dataset.deleteOrder;
        const ok = await ui.confirm({ title: t('ord.deleteTitle'), body: t('ord.deleteBody', { id: ordId }), okLabel: t('action.delete'), danger: true });
        if (!ok) return;
        try {
          await db.orders.remove(ordId);
          ui.snackbar(t('ord.deletedMsg'), { icon: 'delete' });
          await refreshDashboard();
        } catch (err) {
          ui.snackbar(err.message, { icon: 'error' });
        }
        return;
      }
      if ((el = q('[data-edit-review]'))) {
        const r = (state.data.reviews || []).find((x) => x.id === el.dataset.editReview);
        if (r) openEditReviewDialog(r);
        return;
      }
      if ((el = q('[data-del-review]'))) {
        const ok = await ui.confirm({ title: t('acc.rev.deleteTitle'), body: t('acc.rev.deleteBody'), okLabel: t('action.delete'), danger: true });
        if (!ok) return;
        await db.reviews.removeMine(el.dataset.delReview);
        ui.snackbar(t('acc.rev.deleted'), { icon: 'delete' });
        await refreshDashboard();
        return;
      }
      if ((el = q('[data-add-address]'))) return openAddressDialog(null);
      if ((el = q('[data-edit-addr]'))) {
        const addr = (state.data.user.addresses || []).find((a) => a.id === el.dataset.editAddr);
        if (addr) openAddressDialog(addr);
        return;
      }
      if ((el = q('[data-default-addr]'))) {
        const id = el.dataset.defaultAddr;
        const list = (state.data.user.addresses || []).map((a) => ({ ...a, isDefault: a.id === id }));
        state.data.user = await db.auth.update({ addresses: list });
        ui.snackbar(t('acc.addr.saved'), { icon: 'check_circle' });
        renderPanel();
        return;
      }
      if ((el = q('[data-del-addr]'))) {
        const id = el.dataset.delAddr;
        const addr = (state.data.user.addresses || []).find((a) => a.id === id);
        if (!addr) return;
        const ok = await ui.confirm({ title: t('acc.addr.deleteTitle'), body: t('acc.addr.deleteBody', { label: addr.label || 'Alamat' }), okLabel: t('action.delete'), danger: true });
        if (!ok) return;
        const list = (state.data.user.addresses || []).filter((a) => a.id !== id);
        if (list.length && !list.some((a) => a.isDefault)) list[0].isDefault = true;
        state.data.user = await db.auth.update({ addresses: list });
        ui.snackbar(t('acc.addr.saved'), { icon: 'delete' });
        renderTabs();
        renderPanel();
        return;
      }
      if ((el = q('[data-av-color]'))) {
        const draft = getAvatarDraft();
        draft.color = el.dataset.avColor || '';
        updateAvatarCardInPlace();
        return;
      }
      if ((el = q('[data-av-icon]'))) {
        const draft = getAvatarDraft();
        draft.icon = el.dataset.avIcon || 'initial';
        updateAvatarCardInPlace();
        return;
      }
      if ((el = q('#saveAvatarBtn'))) {
        const draft = getAvatarDraft();
        el.disabled = true;
        try {
          state.data.user = await db.auth.update({
            preferences: { avatarColor: draft.color, avatarIcon: draft.icon },
          });
          state.avatarDraft = getSavedAvatar(state.data.user);
          renderHero();
          updateAvatarCardInPlace();
          ui.snackbar(t('acc.set.avatarSaved'), { icon: 'check_circle' });
        } catch (err) {
          el.disabled = false;
          ui.snackbar(err.message || t('common.error'), { icon: 'error' });
        }
        return;
      }
      if ((el = q('[data-set-seed]'))) {
        const seed = el.dataset.setSeed.toUpperCase();
        ui.setTheme({ seed }, e, { skipSync: true });
        document.querySelectorAll('[data-set-seed]').forEach((b) => b.classList.toggle('selected', b.dataset.setSeed === seed));
        const customEl = document.getElementById('setCustomSeed');
        const codeEl = document.getElementById('setSeedCode');
        if (customEl) customEl.value = seed;
        if (codeEl) codeEl.textContent = seed;
        state.data.user = await db.auth.update({ preferences: { seed } });
        return;
      }
      if ((el = q('[data-set-mode]'))) {
        const mode = el.dataset.setMode;
        ui.setTheme({ mode }, e, { skipSync: true });
        document.querySelectorAll('[data-set-mode]').forEach((b) => b.classList.toggle('selected', b.dataset.setMode === mode));
        state.data.user = await db.auth.update({ preferences: { mode } });
        return;
      }
      if ((el = q('[data-set-acc-lang]'))) {
        const nextLang = el.dataset.setAccLang;
        captureProfileDraft();
        i18n.setLang(nextLang, { silentSync: true });
        state.data.user = await db.auth.update({ preferences: { lang: nextLang } });
        return;
      }
      if ((el = q('[data-revoke-session]'))) {
        await db.auth.revokeSession(el.dataset.revokeSession);
        ui.snackbar(t('acc.sec.revoked'), { icon: 'check_circle' });
        await refreshDashboard();
        return;
      }
      if ((el = q('[data-revoke-others]'))) {
        await db.auth.revokeOtherSessions();
        ui.snackbar(t('acc.sec.revoked'), { icon: 'check_circle' });
        await refreshDashboard();
        return;
      }
      if ((el = q('#deleteAccountBtn'))) {
        openDeleteAccountDialog();
        return;
      }
    });

    const panel = document.getElementById('accountPanelRoot');
    panel.addEventListener('input', (e) => {
      if (e.target.id === 'accOrdSearch') {
        state.ordQ = e.target.value;
        const pos = e.target.selectionStart;
        renderPanel();
        const nextInput = document.getElementById('accOrdSearch');
        if (nextInput) { nextInput.focus(); nextInput.setSelectionRange(pos, pos); }
      }
      if (e.target.id === 'setName' || e.target.id === 'setPhone' || e.target.id === 'setBio') {
        captureProfileDraft();
        if (e.target.id === 'setBio') {
          const cnt = document.getElementById('setBioCount');
          if (cnt) cnt.textContent = `${e.target.value.length}/240`;
        }
      }
      if (e.target.id === 'avCustomColor') {
        const draft = getAvatarDraft();
        draft.color = e.target.value.toUpperCase();
        updateAvatarCardInPlace();
      }
      if (e.target.id === 'setCustomSeed') {
        const hex = e.target.value.toUpperCase();
        M3ColorEngine.apply(hex, M3ColorEngine.resolveMode((B.store.get('prefs', {}) || {}).mode));
        const codeEl = document.getElementById('setSeedCode');
        if (codeEl) codeEl.textContent = hex;
      }
    });

    panel.addEventListener('change', async (e) => {
      if (e.target.id === 'setCustomSeed') {
        const hex = e.target.value.toUpperCase();
        ui.setTheme({ seed: hex }, null, { silent: true, skipSync: true });
        document.querySelectorAll('[data-set-seed]').forEach((b) => b.classList.toggle('selected', b.dataset.setSeed === hex));
        const codeEl = document.getElementById('setSeedCode');
        if (codeEl) codeEl.textContent = hex;
        state.data.user = await db.auth.update({ preferences: { seed: hex } });
      }
      if (e.target.matches('[data-notif]')) {
        const key = e.target.dataset.notif;
        state.data.user = await db.auth.update({ preferences: { notifications: { [key]: e.target.checked } } });
        ui.snackbar(t('acc.set.notifSaved'), { icon: 'notifications' });
      }
    });

    panel.addEventListener('submit', async (e) => {
      if (e.target.id === 'profileForm') {
        e.preventDefault();
        if (!e.target.reportValidity()) return;
        const name = document.getElementById('setName').value.trim();
        const phone = document.getElementById('setPhone').value.trim();
        const bio = document.getElementById('setBio').value.trim();
        state.data.user = await db.auth.update({ name, phone, preferences: { bio } });
        state.profileDraft = null;
        ui.snackbar(t('acc.set.profileSaved'), { icon: 'check_circle' });
        renderHero();
        const avNameEl = document.getElementById('avatarPreviewName');
        if (avNameEl) avNameEl.textContent = state.data.user.name;
        const initIcon = document.querySelector('[data-av-icon="initial"] strong');
        if (initIcon) initIcon.textContent = (state.data.user.name || '?').charAt(0);
        updateAvatarCardInPlace();
      }
      if (e.target.id === 'passwordForm') {
        e.preventDefault();
        const cur = document.getElementById('secCurPass').value;
        const next = document.getElementById('secNewPass').value;
        const conf = document.getElementById('secConfPass').value;
        if (next !== conf) {
          ui.snackbar(t('acc.sec.passMismatch'), { icon: 'error' });
          return;
        }
        try {
          await db.auth.update({ currentPassword: cur, newPassword: next });
          ui.snackbar(t('acc.sec.passSaved'), { icon: 'lock' });
          e.target.reset();
        } catch (err) {
          ui.snackbar(err.message, { icon: 'error' });
        }
      }
    });
  }

  document.addEventListener('DOMContentLoaded', async () => {
    await db.ready;
    if (!ui.requireAuth()) return;
    state.tab = getTabFromUrl();
    wireEvents();
    await refreshDashboard();
  });

  document.addEventListener('bloom:change', async (e) => {
    const k = e.detail.key || '';
    if (!db.auth.current()) return;
    if (k === 'wishlist' || k === 'cart' || k === 'orders') {
      try { await refreshDashboard(); } catch (_) {}
    }
  });

  document.addEventListener('bloom:langchange', () => {
    if (!state.data) return;
    renderHero();
    renderTabs();
    renderPanel();
  });
})(window.Bloom);

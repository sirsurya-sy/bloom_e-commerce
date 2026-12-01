/**
 * BLOOM — i18n (Bahasa Indonesia / English)
 * Usage:
 *   Bloom.i18n.add({ id: {...}, en: {...} })      // register page strings
 *   Bloom.t('key', { name: 'Ana' })               // translate with {name} vars
 *   Bloom.i18n.pick({ id: '...', en: '...' })     // pick localized field
 *   <span data-i18n="key"></span>                 // static text
 *   data-i18n-html / data-i18n-placeholder / data-i18n-aria / data-i18n-title
 * Fires `bloom:langchange` on document when language switches.
 */
window.Bloom = window.Bloom || {};
(function (B) {
  const dict = { id: {}, en: {} };
  let lang = 'id';
  try { lang = (JSON.parse(localStorage.getItem('bloom.prefs')) || {}).lang || 'id'; } catch (e) {}

  function add(obj) {
    Object.keys(obj).forEach((l) => { dict[l] = Object.assign(dict[l] || {}, obj[l]); });
  }

  function t(key, vars) {
    let s = (dict[lang] && dict[lang][key]) ?? dict.id[key] ?? key;
    if (vars) s = s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
    return s;
  }

  function pick(v) {
    if (v == null) return '';
    if (typeof v === 'object') return v[lang] ?? v.id ?? v.en ?? '';
    return v;
  }

  function apply(root) {
    root = root || document;
    const vars = { y: new Date().getFullYear() };
    root.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n, vars); });
    root.querySelectorAll('[data-i18n-html]').forEach((el) => {
      if (el.dataset.i18nHtml === 'home.headline' && el.dataset.appliedLang === lang && el.querySelector('.italic-accent.is-handwritten')) {
        return;
      }
      el.innerHTML = t(el.dataset.i18nHtml, vars);
      el.dataset.appliedLang = lang;
    });
    root.querySelectorAll('[data-i18n-placeholder]').forEach((el) => { el.placeholder = t(el.dataset.i18nPlaceholder); });
    root.querySelectorAll('[data-i18n-aria]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
    root.querySelectorAll('[data-i18n-title]').forEach((el) => { el.title = t(el.dataset.i18nTitle); });
    root.querySelectorAll('[data-i18n-tooltip]').forEach((el) => { el.dataset.tooltip = t(el.dataset.i18nTooltip); });
    const tk = document.body && document.body.dataset.titleKey;
    if (tk) document.title = `${t(tk)} — Bloom`;
  }

  function setLang(l, opts = {}) {
    if (l === lang) return;
    lang = l;
    document.documentElement.lang = l;
    try {
      const p = JSON.parse(localStorage.getItem('bloom.prefs')) || {};
      p.lang = l;
      localStorage.setItem('bloom.prefs', JSON.stringify(p));
    } catch (e) {}
    apply();
    document.dispatchEvent(new CustomEvent('bloom:langchange', { detail: { lang: l, silentSync: !!opts.silentSync } }));
  }

  B.i18n = { add, t, pick, apply, setLang, lang: () => lang, dict };
  B.t = t;

  /* ---------------- Core / shared strings ---------------- */
  add({
    id: {
      'brand.tagline': 'Every Flower Has a Feeling.',
      'nav.home': 'Beranda', 'nav.shop': 'Katalog', 'nav.moments': 'Momen', 'nav.track': 'Lacak Pesanan', 'nav.about': 'Cerita Kami',
      'nav.wishlist': 'Favorit', 'nav.cart': 'Keranjang', 'nav.account': 'Akun', 'nav.dashboard': 'Dashboard Saya', 'nav.settings': 'Pengaturan Akun', 'nav.orders': 'Pesanan Saya', 'nav.admin': 'Dashboard Admin',
      'nav.login': 'Masuk', 'nav.register': 'Daftar', 'nav.logout': 'Keluar', 'nav.menu': 'Menu', 'nav.explore': 'Jelajahi', 'nav.myAccount': 'Akun Saya',
      'action.search': 'Cari', 'action.theme': 'Tema & warna', 'action.lang': 'Ganti bahasa', 'action.close': 'Tutup', 'action.cancel': 'Batal',
      'action.confirm': 'Konfirmasi', 'action.save': 'Simpan', 'action.delete': 'Hapus', 'action.edit': 'Ubah', 'action.back': 'Kembali', 'action.undo': 'Urungkan',
      'action.viewAll': 'Lihat semua', 'action.addToCart': 'Tambah ke Keranjang', 'action.buyNow': 'Beli Sekarang', 'action.shopNow': 'Belanja Sekarang',
      'action.continueShopping': 'Lanjut Belanja', 'action.ok': 'Mengerti',
      'search.placeholder': 'Cari bunga, perasaan, atau momen…', 'search.empty': 'Tidak ada hasil untuk "{q}"', 'search.hint': 'Coba: mawar, terima kasih, ulang tahun',
      'search.seeAll': 'Lihat semua hasil untuk "{q}"', 'search.popular': 'Pencarian populer',
      'theme.title': 'Warna Material You', 'theme.custom': 'Warna kustom', 'theme.mode': 'Mode tampilan', 'theme.light': 'Terang', 'theme.dark': 'Gelap', 'theme.system': 'Sistem',
      'theme.reset': 'Kembalikan warna Bloom', 'theme.changed': 'Tema diperbarui',
      'cart.added': '{name} ditambahkan ke keranjang', 'cart.view': 'Lihat', 'cart.outOfStock': 'Maaf, stok habis',
      'wish.added': 'Disimpan ke favorit', 'wish.removed': 'Dihapus dari favorit',
      'auth.loggedOut': 'Anda telah keluar. Sampai jumpa lagi!', 'auth.required': 'Silakan masuk terlebih dahulu', 'auth.adminOnly': 'Halaman ini khusus admin',
      'auth.hello': 'Halo, {name}',
      'auth.modalTitle': 'Masuk atau Buat Akun',
      'auth.modalCart': 'Masuk atau daftar akun terlebih dahulu untuk menambahkan produk ke keranjang dan melanjutkan belanja.',
      'auth.modalWish': 'Masuk atau daftar akun terlebih dahulu untuk menyimpan rangkaian bunga favoritmu.',
      'auth.modalCheckout': 'Masuk atau daftar akun terlebih dahulu sebelum melanjutkan ke checkout pesanan.',
      'auth.modalDefault': 'Silakan masuk atau buat akun untuk mengakses fitur akun BLOOM.',
      'auth.tabLogin': 'Masuk', 'auth.tabRegister': 'Daftar Akun',
      'auth.email': 'Email', 'auth.password': 'Password', 'auth.name': 'Nama Lengkap', 'auth.phone': 'Nomor Telepon',
      'auth.badCreds': 'Email atau password salah', 'auth.emailExists': 'Email sudah terdaftar', 'auth.passMin': 'Password minimal 6 karakter',
      'auth.openFull': 'Buka halaman penuh', 'auth.showPass': 'Tampilkan password', 'auth.hidePass': 'Sembunyikan password', 'auth.rememberMe': 'Ingat saya',
      'badge.bestseller': 'Terlaris', 'badge.new': 'Baru', 'badge.sale': 'Promo', 'badge.soldout': 'Habis', 'badge.lowStock': 'Sisa {n}',
      'product.sold': '{n} terjual', 'product.reviews': '{n} ulasan', 'product.from': 'Mulai',
      'feeling.all': 'Semua', 'feeling.love': 'Cinta', 'feeling.gratitude': 'Terima Kasih', 'feeling.joy': 'Bahagia', 'feeling.care': 'Perhatian',
      'feeling.celebration': 'Perayaan', 'feeling.sympathy': 'Duka Cita',
      'type.bouquet': 'Buket', 'type.box': 'Flower Box', 'type.vase': 'Vas', 'type.basket': 'Keranjang Bunga',
      'size.s': 'Petite', 'size.m': 'Classic', 'size.l': 'Grand',
      'status.awaiting_payment': 'Menunggu Pembayaran', 'status.paid': 'Dibayar', 'status.processing': 'Dirangkai', 'status.shipped': 'Dalam Pengiriman',
      'status.delivered': 'Diterima', 'status.cancelled': 'Dibatalkan', 'status.expired': 'Kedaluwarsa',
      'ord.deleteHistory': 'Hapus Riwayat', 'ord.deleteTitle': 'Hapus riwayat pesanan?',
      'ord.deleteBody': 'Riwayat pesanan {id} akan dihapus permanen dan tidak bisa dikembalikan.', 'ord.deletedMsg': 'Riwayat pesanan dihapus',
      'pay.bank': 'Transfer Bank / Virtual Account', 'pay.ewallet': 'E-Wallet', 'pay.qris': 'QRIS', 'pay.card': 'Kartu Kredit / Debit', 'pay.cod': 'Bayar di Tempat (COD)',
      'footer.desc': 'BLOOM adalah toko bunga yang menghadirkan rangkaian penuh makna untuk setiap momen. Setiap bunga memiliki cerita, dan setiap rangkaian menyampaikan perasaan dengan cara yang istimewa.',
      'footer.shop': 'Belanja', 'footer.help': 'Bantuan', 'footer.company': 'Bloom', 'footer.allFlowers': 'Semua Bunga', 'footer.bestsellers': 'Terlaris',
      'footer.newArrivals': 'Koleksi Baru', 'footer.track': 'Lacak Pesanan', 'footer.payment': 'Metode Pembayaran', 'footer.shipping': 'Pengiriman',
      'footer.faq': 'FAQ', 'footer.story': 'Cerita Kami', 'footer.values': 'Nilai Kami', 'footer.contact': 'Kontak', 'footer.rights': '© {y} BLOOM Floral Boutique. Dibuat dengan penuh perasaan.',
      'common.loading': 'Memuat…', 'common.or': 'atau', 'common.free': 'Gratis', 'common.total': 'Total', 'common.subtotal': 'Subtotal', 'common.qty': 'Jumlah',
      'common.items': '{n} item', 'common.required': 'Wajib diisi', 'common.notFound': 'Halaman tidak ditemukan',
    },
    en: {
      'brand.tagline': 'Every Flower Has a Feeling.',
      'nav.home': 'Home', 'nav.shop': 'Shop', 'nav.moments': 'Moments', 'nav.track': 'Track Order', 'nav.about': 'Our Story',
      'nav.wishlist': 'Wishlist', 'nav.cart': 'Cart', 'nav.account': 'Account', 'nav.dashboard': 'My Dashboard', 'nav.settings': 'Account Settings', 'nav.orders': 'My Orders', 'nav.admin': 'Admin Dashboard',
      'nav.login': 'Sign in', 'nav.register': 'Sign up', 'nav.logout': 'Sign out', 'nav.menu': 'Menu', 'nav.explore': 'Explore', 'nav.myAccount': 'My Account',
      'action.search': 'Search', 'action.theme': 'Theme & color', 'action.lang': 'Change language', 'action.close': 'Close', 'action.cancel': 'Cancel',
      'action.confirm': 'Confirm', 'action.save': 'Save', 'action.delete': 'Delete', 'action.edit': 'Edit', 'action.back': 'Back', 'action.undo': 'Undo',
      'action.viewAll': 'View all', 'action.addToCart': 'Add to Cart', 'action.buyNow': 'Buy Now', 'action.shopNow': 'Shop Now',
      'action.continueShopping': 'Continue Shopping', 'action.ok': 'Got it',
      'search.placeholder': 'Search flowers, feelings, or moments…', 'search.empty': 'No results for "{q}"', 'search.hint': 'Try: rose, thank you, birthday',
      'search.seeAll': 'See all results for "{q}"', 'search.popular': 'Popular searches',
      'theme.title': 'Material You color', 'theme.custom': 'Custom color', 'theme.mode': 'Display mode', 'theme.light': 'Light', 'theme.dark': 'Dark', 'theme.system': 'System',
      'theme.reset': 'Restore Bloom color', 'theme.changed': 'Theme updated',
      'cart.added': '{name} added to cart', 'cart.view': 'View', 'cart.outOfStock': 'Sorry, out of stock',
      'wish.added': 'Saved to wishlist', 'wish.removed': 'Removed from wishlist',
      'auth.loggedOut': 'You have signed out. See you soon!', 'auth.required': 'Please sign in first', 'auth.adminOnly': 'This page is for admins only',
      'auth.hello': 'Hi, {name}',
      'auth.modalTitle': 'Sign In or Create Account',
      'auth.modalCart': 'Sign in or create an account to add arrangements to your bag and continue shopping.',
      'auth.modalWish': 'Sign in or create an account to save your favorite floral arrangements.',
      'auth.modalCheckout': 'Sign in or create an account before proceeding to checkout.',
      'auth.modalDefault': 'Please sign in or create an account to access BLOOM account features.',
      'auth.tabLogin': 'Sign In', 'auth.tabRegister': 'Create Account',
      'auth.email': 'Email', 'auth.password': 'Password', 'auth.name': 'Full Name', 'auth.phone': 'Phone Number',
      'auth.badCreds': 'Invalid email or password', 'auth.emailExists': 'Email is already registered', 'auth.passMin': 'Password must be at least 6 characters',
      'auth.openFull': 'Open full page', 'auth.showPass': 'Show password', 'auth.hidePass': 'Hide password', 'auth.rememberMe': 'Remember me',
      'badge.bestseller': 'Bestseller', 'badge.new': 'New', 'badge.sale': 'Sale', 'badge.soldout': 'Sold out', 'badge.lowStock': '{n} left',
      'product.sold': '{n} sold', 'product.reviews': '{n} reviews', 'product.from': 'From',
      'feeling.all': 'All', 'feeling.love': 'Love', 'feeling.gratitude': 'Gratitude', 'feeling.joy': 'Joy', 'feeling.care': 'Care',
      'feeling.celebration': 'Celebration', 'feeling.sympathy': 'Sympathy',
      'type.bouquet': 'Bouquet', 'type.box': 'Flower Box', 'type.vase': 'Vase', 'type.basket': 'Flower Basket',
      'size.s': 'Petite', 'size.m': 'Classic', 'size.l': 'Grand',
      'status.awaiting_payment': 'Awaiting Payment', 'status.paid': 'Paid', 'status.processing': 'Being Arranged', 'status.shipped': 'Out for Delivery',
      'status.delivered': 'Delivered', 'status.cancelled': 'Cancelled', 'status.expired': 'Expired',
      'ord.deleteHistory': 'Delete History', 'ord.deleteTitle': 'Delete order history?',
      'ord.deleteBody': 'Order history {id} will be permanently deleted and cannot be undone.', 'ord.deletedMsg': 'Order history deleted',
      'pay.bank': 'Bank Transfer / Virtual Account', 'pay.ewallet': 'E-Wallet', 'pay.qris': 'QRIS', 'pay.card': 'Credit / Debit Card', 'pay.cod': 'Cash on Delivery',
      'footer.desc': 'BLOOM is a floral boutique dedicated to turning feelings into beautiful floral arrangements. Every flower tells a story, and every bouquet is made to make moments more meaningful.',
      'footer.shop': 'Shop', 'footer.help': 'Help', 'footer.company': 'Bloom', 'footer.allFlowers': 'All Flowers', 'footer.bestsellers': 'Bestsellers',
      'footer.newArrivals': 'New Arrivals', 'footer.track': 'Track Order', 'footer.payment': 'Payment Methods', 'footer.shipping': 'Delivery',
      'footer.faq': 'FAQ', 'footer.story': 'Our Story', 'footer.values': 'Our Values', 'footer.contact': 'Contact', 'footer.rights': '© {y} BLOOM Floral Boutique. Made with feeling.',
      'common.loading': 'Loading…', 'common.or': 'or', 'common.free': 'Free', 'common.total': 'Total', 'common.subtotal': 'Subtotal', 'common.qty': 'Quantity',
      'common.items': '{n} items', 'common.required': 'Required', 'common.notFound': 'Page not found',
    },
  });
})(window.Bloom);

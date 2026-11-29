# BLOOM

**Toko bunga digital untuk menyampaikan perasaan.** BLOOM adalah prototipe toko bunga responsif yang membantu pengunjung menemukan rangkaian, menyimpan produk favorit, dan mencoba alur pemesanan dari awal hingga pelacakan.

> **Website live:** [https://bloom-kappa-two.vercel.app/](https://bloom-kappa-two.vercel.app/)
> **Catatan:** Website ini merupakan simulasi sisi-klien. Jangan gunakan data pribadi atau informasi pembayaran nyata.

## Daftar Isi

- [Tentang BLOOM](#tentang-bloom)
- [Fitur](#fitur)
- [Panduan Penggunaan](#panduan-penggunaan)
- [Panduan Admin Demo](#panduan-admin-demo)
- [Halaman Website](#halaman-website)
- [Teknologi dan Penyimpanan Data](#teknologi-dan-penyimpanan-data)
- [Menjalankan Secara Lokal](#menjalankan-secara-lokal)
- [Pengujian](#pengujian)
- [Struktur Proyek](#struktur-proyek)
- [Batasan dan Keamanan](#batasan-dan-keamanan)

## Tentang BLOOM

BLOOM menyajikan katalog rangkaian bunga berdasarkan jenis dan suasana, seperti cinta, rasa syukur, kebahagiaan, perhatian, perayaan, dan simpati. Pengunjung dapat melihat detail produk, memilih ukuran, menyimpan favorit, mengelola keranjang, lalu mencoba checkout dan pelacakan pesanan.

Antarmuka tersedia dalam bahasa Indonesia dan Inggris. Preferensi bahasa serta tema disimpan di browser. Website dibuat menggunakan HTML, CSS, dan JavaScript tanpa framework maupun proses build.

## Fitur

### Pengalaman belanja

- Beranda dengan produk pilihan dan pencari rangkaian berdasarkan suasana.
- Katalog dengan pencarian, filter suasana dan jenis rangkaian, serta pengurutan produk.
- Halaman detail dengan deskripsi, ukuran, harga, produk terkait, dan ulasan.
- Ukuran produk S, M, dan L dengan penyesuaian harga.
- Keranjang belanja dengan pengaturan jumlah dan ringkasan harga.
- Wishlist untuk menyimpan produk favorit.
- Checkout demo dengan data penerima, pesan kartu ucapan, pilihan pengiriman, metode pembayaran, dan kupon.
- Halaman pembayaran demo, riwayat pesanan, dan pelacakan dengan linimasa status.

### Pengaturan dan administrasi

- Bahasa antarmuka Indonesia dan Inggris.
- Preferensi tema dan warna yang tersimpan di browser.
- Dashboard admin demo untuk mengelola produk, pesanan, promosi/kupon, pelanggan, dan ulasan.
- Data contoh produk dan ulasan yang diinisialisasi pada browser saat website pertama kali dibuka.

## Panduan Penggunaan

### 1. Buka website

Kunjungi [bloom-kappa-two.vercel.app](https://bloom-kappa-two.vercel.app/) melalui browser desktop atau ponsel. Gunakan menu navigasi untuk membuka beranda, katalog, wishlist, keranjang, dan fitur lainnya.

### 2. Temukan rangkaian

1. Buka [Katalog](https://bloom-kappa-two.vercel.app/catalog.html) atau gunakan pencari rangkaian di beranda.
2. Masukkan nama bunga atau kata kunci pada kolom pencarian.
3. Gunakan filter suasana dan jenis rangkaian untuk mempersempit pilihan.
4. Ubah urutan produk, misalnya berdasarkan harga atau popularitas.
5. Pilih kartu produk untuk melihat detail.

### 3. Pilih produk dan simpan keinginan

1. Pada halaman produk, pilih ukuran yang tersedia dan jumlah rangkaian.
2. Tekan **Tambah ke Keranjang** untuk memasukkan produk ke keranjang.
3. Gunakan tombol wishlist pada produk untuk menyimpan atau menghapusnya dari daftar favorit.
4. Buka [Keranjang](https://bloom-kappa-two.vercel.app/cart.html) untuk memeriksa item, mengubah jumlah, atau menghapus produk.

### 4. Daftar atau masuk

Pembuatan pesanan dan akses ke beberapa halaman memerlukan akun demo.

- Pengunjung baru dapat membuat akun melalui [Daftar](https://bloom-kappa-two.vercel.app/register.html). Isi nama, email, nomor telepon, dan kata sandi minimal 6 karakter.
- Jika sudah memiliki akun pada browser yang sama, masuk melalui [Login](https://bloom-kappa-two.vercel.app/login.html).
- Akun demo hanya tersimpan di browser dan origin website tersebut. Akun tidak dibagikan atau disinkronkan ke perangkat lain.

### 5. Selesaikan checkout

1. Dari keranjang, pilih **Checkout**.
2. Isi nama penerima, nomor telepon, alamat, kota, dan kode pos. Pesan kartu ucapan bersifat opsional.
3. Pilih metode pengiriman:
   - **Reguler:** biaya dasar Rp25.000; gratis untuk subtotal minimal Rp500.000.
   - **Express 3 Jam:** Rp45.000.
   - **Ambil di Toko:** tanpa biaya pengiriman.
4. Pilih metode pembayaran demo: transfer bank/virtual account, e-wallet, QRIS, kartu, atau COD.
5. Opsional, masukkan salah satu kode promo berikut pada ringkasan checkout:
   - `BLOOM10` — diskon 10%.
   - `FIRSTBLOOM` — potongan Rp50.000 dengan minimum pembelian Rp300.000.
   - `FREESHIP` — kupon gratis ongkir.
6. Tinjau total, kemudian tekan **Buat Pesanan**.

Nilai pengiriman dan promo adalah aturan demo yang tertanam pada source. Periksa ringkasan checkout untuk total akhir.

### 6. Konfirmasi pembayaran dan lacak pesanan

Setelah checkout, website membuka halaman pembayaran yang menampilkan ID pesanan dan status. Tekan **Konfirmasi Pembayaran** untuk menyimulasikan pembayaran berhasil; tombol ini tidak memproses uang.

- Buka [Pesanan Saya](https://bloom-kappa-two.vercel.app/orders.html) untuk melihat pesanan pada akun browser yang sedang digunakan.
- Buka [Lacak Pesanan](https://bloom-kappa-two.vercel.app/tracking.html), lalu masukkan ID pesanan atau nomor resi yang ditampilkan.
- Status dan pergerakan pengiriman merupakan data simulasi, bukan informasi kurir sungguhan.

### 7. Ubah bahasa atau tampilan

Gunakan tombol bahasa pada header untuk berganti antara Indonesia dan English. Tombol tema menyediakan mode terang/gelap; menu **Tema & warna** juga menyediakan pilihan mengikuti sistem, warna kustom, dan pengaturan ulang warna. Preferensi disimpan secara lokal pada browser.

## Panduan Admin Demo

Pada browser/origin yang baru, BLOOM menyediakan akun admin demo:

| Kolom | Nilai |
| --- | --- |
| Email | `admin@bloom.id` |
| Kata sandi | `admin123` |

Cara membuka dashboard:

1. Masuk menggunakan akun admin demo di [halaman login](https://bloom-kappa-two.vercel.app/login.html).
2. Buka [Dashboard Admin](https://bloom-kappa-two.vercel.app/admin.html).
3. Gunakan tab dashboard untuk meninjau dan mengelola data demo, seperti produk, pesanan, kupon, pelanggan, atau ulasan.

Perubahan admin hanya memengaruhi penyimpanan browser tersebut. Kredensial ini bersifat publik untuk keperluan demonstrasi, bukan akun rahasia atau autentikasi yang aman untuk produksi.

## Halaman Website

| Halaman | Source | Website live |
| --- | --- | --- |
| Beranda | [`index.html`](index.html) | [Buka](https://bloom-kappa-two.vercel.app/index.html) |
| Katalog | [`catalog.html`](catalog.html) | [Buka](https://bloom-kappa-two.vercel.app/catalog.html) |
| Detail produk | [`product.html`](product.html) | [Buka contoh produk](https://bloom-kappa-two.vercel.app/product.html?id=p01) |
| Wishlist | [`wishlist.html`](wishlist.html) | [Buka](https://bloom-kappa-two.vercel.app/wishlist.html) |
| Keranjang | [`cart.html`](cart.html) | [Buka](https://bloom-kappa-two.vercel.app/cart.html) |
| Checkout | [`checkout.html`](checkout.html) | [Buka](https://bloom-kappa-two.vercel.app/checkout.html) |
| Pembayaran | [`payment.html`](payment.html) | [Buka](https://bloom-kappa-two.vercel.app/payment.html) |
| Riwayat pesanan | [`orders.html`](orders.html) | [Buka](https://bloom-kappa-two.vercel.app/orders.html) |
| Pelacakan | [`tracking.html`](tracking.html) | [Buka](https://bloom-kappa-two.vercel.app/tracking.html) |
| Login | [`login.html`](login.html) | [Buka](https://bloom-kappa-two.vercel.app/login.html) |
| Daftar | [`register.html`](register.html) | [Buka](https://bloom-kappa-two.vercel.app/register.html) |
| Admin | [`admin.html`](admin.html) | [Buka](https://bloom-kappa-two.vercel.app/admin.html) |

Halaman checkout, pesanan, dan admin dapat mengarahkan pengunjung yang belum masuk ke halaman login.

## Teknologi dan Penyimpanan Data

- **Frontend:** HTML5, CSS3, JavaScript vanilla.
- **Penyimpanan:** `localStorage` browser dengan awalan kunci `bloom.`.
- **Data awal:** katalog, ulasan, dan pesanan contoh berada di [`js/data.js`](js/data.js); aturan data dan alur demo berada di [`js/store.js`](js/store.js).
- **Tampilan:** token desain dan komponen bersama berada di folder [`css/`](css/).
- **Font dan ikon:** font serta Material Symbols dimuat dari Google Fonts; koneksi internet diperlukan agar aset eksternal tersebut tersedia.
- **Build:** tidak memerlukan instalasi paket, bundler, atau proses kompilasi.

Data lokal terpisah berdasarkan browser dan alamat website. Data di `localhost`, domain Vercel, profil browser berbeda, dan perangkat berbeda tidak otomatis sama.

### Menghapus data demo pada browser

Untuk mengatur ulang data BLOOM pada origin yang sedang dibuka, buka Developer Tools browser (biasanya `F12`), pilih Console, lalu jalankan:

```js
Object.keys(localStorage)
  .filter((key) => key.startsWith('bloom.'))
  .forEach((key) => localStorage.removeItem(key));
location.reload();
```

Tindakan ini menghapus akun demo, wishlist, keranjang, preferensi, serta perubahan pesanan/produk pada browser dan origin tersebut. Data di origin atau perangkat lain tidak terpengaruh.

## Menjalankan Secara Lokal

Tidak diperlukan instalasi dependency.

### Opsi 1: Python pada Windows

1. Buka PowerShell pada folder proyek.
2. Jalankan server statis:

   ```powershell
   py -m http.server 8000
   ```

3. Buka [http://localhost:8000](http://localhost:8000) di browser.
4. Untuk menghentikan server, tekan `Ctrl+C` pada PowerShell.

Jika perintah `py` tidak tersedia, instal Python atau gunakan ekstensi **Live Server** di VS Code: klik kanan `index.html`, lalu pilih **Open with Live Server**.

> Jalankan melalui server HTTP, bukan dengan membuka file HTML langsung (`file://`), agar navigasi dan penyimpanan browser bekerja konsisten.

## Pengujian

Ringkasan dari pengujian deployment pada **29 November 2026**:

- **20/20** skenario fungsional lulus setelah retest untuk navigasi menu dan alur pembayaran/pesanan.
- **48/48** pemeriksaan responsif lulus: 12 halaman pada lebar 360, 768, 1024, dan 1440 piksel setelah font dan layout selesai dimuat.
- Pengukuran terlalu dini sempat menunjukkan overflow sesaat pada halaman produk di 360 piksel sebelum font selesai dimuat; layout stabil tidak menunjukkan overflow.
- Lighthouse, pengukuran kontras numerik, screen reader, dan sesi tiga calon pengguna belum menghasilkan bukti lulus.

Lihat [laporan pengujian](report/Pengujian.docx) dan [dokumen riset](report/Riset.docx) untuk cakupan, status, batasan, dan catatan pengujian selengkapnya.

## Struktur Proyek

```text
.
├── assets/
│   ├── featured/          # Gambar banner/unggulan
│   └── products/          # Gambar produk
├── css/
│   ├── tokens.css         # Token warna, tipografi, dan tema
│   ├── base.css           # Layout dan komponen bersama
│   ├── home.css           # Gaya halaman beranda
│   └── styles.css         # Gaya halaman dan storefront
├── js/
│   ├── data.js            # Katalog, ulasan, dan data contoh
│   ├── store.js           # Penyimpanan lokal dan aturan demo
│   ├── i18n.js            # Bahasa Indonesia/Inggris
│   ├── color-engine.js    # Preferensi tema dan warna
│   ├── ui.js              # Helper UI dan navigasi bersama
│   ├── home.js            # Interaksi beranda
│   ├── catalog.js         # Pencarian/filter katalog
│   ├── product.js         # Detail produk dan ulasan
│   ├── admin.js           # Logika dashboard admin
│   ├── app.js             # Perilaku aplikasi bersama
│   └── motion.js          # Efek gerak dan interaksi
├── report/
│   ├── Pengujian.docx     # Laporan pengujian
│   └── Riset.docx         # Dokumen riset dan desain
├── index.html
├── catalog.html
├── product.html
├── cart.html
├── checkout.html
├── payment.html
├── orders.html
├── tracking.html
├── wishlist.html
├── login.html
├── register.html
├── admin.html
└── README.md
```

Foto produk menggunakan pola `assets/products/<id-produk>.jpg`, misalnya `p01.jpg`. Jika foto tidak tersedia, aplikasi dapat menampilkan placeholder bunga.

## Batasan dan Keamanan

- BLOOM adalah prototipe frontend; tidak tersedia backend, API, database terpusat, email, atau sinkronisasi akun lintas perangkat.
- Pembayaran, pengiriman, tracking, dan status pesanan hanya simulasi. Tidak ada uang atau layanan kurir yang diproses.
- Akun demo dan pemeriksaan peran dijalankan di browser. Mekanisme ini bukan autentikasi atau kontrol keamanan untuk produksi.
- Jangan memasukkan kata sandi yang dipakai di layanan lain, data pribadi nyata, atau informasi kartu/pembayaran.
- Perubahan data tersimpan di browser saat ini dan dapat hilang jika data situs dihapus atau browser mengganti origin.

# BLOOM

**Toko bunga digital untuk menyampaikan perasaan.** BLOOM adalah aplikasi e-commerce toko bunga responsif dengan desain Material You, dukungan bilingual (Indonesia/English), backend REST API (Hono + TypeScript), dan database PostgreSQL (Neon / PGlite).

> **Website live:** [https://bloom-kappa-two.vercel.app/](https://bloom-kappa-two.vercel.app/)
> **Catatan:** Pembayaran dan pelacakan kurir merupakan simulasi internal backend untuk keperluan pembelajaran/portofolio (tidak memproses uang sungguhan).

## Daftar Isi

- [Fitur](#fitur)
- [Arsitektur & Tech Stack (Gratis Rp 0)](#arsitektur--tech-stack-gratis-rp-0)
- [Menjalankan Secara Lokal](#menjalankan-secara-lokal)
- [Panduan Setup Manual & Deploy Gratis ke Vercel](#panduan-setup-manual--deploy-gratis-ke-vercel)
- [Pengujian](#pengujian)
- [Struktur Proyek](#struktur-proyek)

## Fitur

### Pengalaman Belanja
- Beranda editorial dengan pencari rangkaian berdasarkan suasana (*feeling*), tipe, dan ukuran (`S`, `M`, `L`).
- Katalog dengan pencarian, filter perasaan & jenis rangkaian, serta pengurutan.
- Halaman detail produk dengan galeri, harga per ukuran, produk terkait, dan ulasan terverifikasi (*verified buyer*).
- Keranjang belanja dan wishlist yang tersimpan di PostgreSQL per akun pengguna.
- Checkout transaksional dengan validasi stok & kupon (`BLOOM10`, `FIRSTBLOOM`, `FREESHIP`) di server serta dukungan `Idempotency-Key`.
- Pembayaran simulasi dan pelacakan pesanan (*tracking*) dengan progres otomatis berbasis jadwal di server serta penyamaran PII untuk akses publik.

### Administrasi & Keamanan
- Autentikasi session berbasis cookie `httpOnly` + `SameSite=Lax` dengan password hashing `scrypt`.
- Rate limiting berbasis database untuk endpoint login & registrasi.
- Dashboard Admin ([`public/admin.html`](public/admin.html)) dengan otorisasi peran di server (`admin` vs `customer`) untuk mengelola produk, upload foto, pesanan, kurir/tracking, kupon, pengguna, dan ulasan.
- Preferensi tema warna dinamis Material You dan bahasa tetap disimpan lokal di browser (`localStorage` kunci `bloom.prefs`).

## Arsitektur & Tech Stack (Gratis Rp 0)

- **Frontend:** Vanilla HTML5, CSS3 (Material You tokens), JavaScript (`public/`).
- **Backend API:** [Hono](https://hono.dev/) (TypeScript) dengan validasi [Zod](https://zod.dev/), berjalan di Vercel Serverless Functions (`api/index.ts`) dan Node.js lokal (`server/dev.ts`).
- **Database & ORM:** PostgreSQL dengan [Drizzle ORM](https://orm.drizzle.team/):
  - **Produksi:** **Neon Serverless Postgres** (paket Free, tanpa kartu kredit).
  - **Lokal & Pengujian:** **PGlite** (`@electric-sql/pglite`) otomatis di `.data/bloom-pg` jika `DATABASE_URL` kosong.
- **Upload Foto Produk:** **Vercel Blob** (paket Hobby, tanpa kartu kredit) di produksi, dan folder lokal `.data/uploads` di pengembangan lokal.

## Menjalankan Secara Lokal

Prasyarat: **Node.js 20+** dan **npm**. Tidak perlu menginstal PostgreSQL terpisah karena server lokal otomatis menjalankan PostgreSQL tertanam (PGlite) dan mengisi data awal (*seed*).

1. Instal dependensi:

   ```bash
   npm install
   ```

2. Jalankan server pengembangan fullstack:

   ```bash
   npm run dev
   ```

3. Buka [http://localhost:3000](http://localhost:3000).
   - Saat dijalankan lokal tanpa `ADMIN_PASSWORD`, akun admin dev otomatis dibuat:
     - Email: `admin@bloom.id`
     - Kata sandi dev lokal akan dicetak di terminal saat server menyala (default dev: `bloom-dev-admin-2026`).

### Perintah NPM Lainnya

```bash
npm run typecheck   # Cek tipe TypeScript
npm test            # Jalankan seluruh automated tests (Vitest + in-memory PGlite)
npm run db:generate # Generate migrasi SQL Drizzle baru
npm run db:migrate  # Jalankan migrasi SQL ke DATABASE_URL (atau .data/bloom-pg)
npm run db:seed     # Jalankan seed data secara manual
```

## Panduan Setup Manual & Deploy Gratis ke Vercel

1. **Buat Database Neon (Rp 0, tanpa kartu kredit):**
   - Daftar di [neon.tech](https://neon.tech) dan buat project PostgreSQL baru.
   - Salin connection string `DATABASE_URL` (format `postgres://...`).
2. **Jalankan Migrasi ke Neon (sekali dari laptop Anda):**
   - Buat file `.env` berdasarkan `.env.example`, isi `DATABASE_URL` dan `ADMIN_PASSWORD` yang kuat.
   - Jalankan:
     ```bash
     npm run db:migrate
     ```
   - *(Opsional)* Jalankan `npm run db:seed` sekarang, atau biarkan API Vercel melakukan seeding awal otomatis saat request pertama tiba (selama `ADMIN_PASSWORD` sudah diset di Vercel).
3. **Buat Vercel Blob Store (Rp 0, tanpa kartu kredit):**
   - Di Dashboard Project Vercel -> tab **Storage** -> **Create Database** -> pilih **Blob** (akses **Public**) -> **Connect to Project**.
   - Vercel otomatis menambahkan `BLOB_STORE_ID` & `BLOB_WEBHOOK_PUBLIC_KEY` (OIDC) atau `BLOB_READ_WRITE_TOKEN` ke Environment Variables project Anda.
4. **Set Environment Variables di Vercel Dashboard -> Settings -> Environment Variables:**
   - `DATABASE_URL` = connection string Neon Anda
   - `ADMIN_EMAIL` = email admin pilihan Anda (misal `admin@bloom.id`)
   - `ADMIN_PASSWORD` = password admin yang kuat (**jangan** gunakan password demo lokal)
   - Variabel Blob (`BLOB_STORE_ID` / `BLOB_READ_WRITE_TOKEN`) = otomatis terisi saat Blob Store dihubungkan
5. **Pastikan Setting Build di Vercel:**
   - **Framework Preset:** `Other` (sudah diatur di `vercel.json` bersama `outputDirectory: "public"` dan rewrite `/api/(.*)` -> `/api/index.ts`).
   - Push perubahan ke GitHub (`git push`), maka Vercel akan otomatis build dan deploy.

> **Catatan aturan Vercel Hobby:** Paket gratis Vercel Hobby hanya ditujukan untuk penggunaan non-komersial (proyek sekolah/SAS, portofolio, dan pembelajaran).

## Pengujian

Jalankan test suite terintegrasi (menggunakan in-memory PGlite PostgreSQL + Hono HTTP test):

```bash
npm run typecheck
npm test
```

## Struktur Proyek

```text
.
├── api/
│   └── index.ts          # Entrypoint Vercel Serverless Function (Hono + Neon + Vercel Blob)
├── drizzle/              # File migrasi SQL PostgreSQL (Drizzle Kit)
├── public/               # Aset frontend statis (dilayani CDN Vercel & serveStatic lokal)
│   ├── assets/           # Foto banner dan produk bawaan
│   ├── css/              # Token Material You dan gaya halaman
│   ├── js/               # Layer API klien (store.js), UI, i18n, animasi
│   └── *.html            # 12 halaman storefront & admin
├── server/
│   ├── db/               # Skema Drizzle, konektor Neon & PGlite, migrasi, seed
│   ├── lib/              # Auth/scrypt, pricing, tracking sync, rate-limit, storage
│   ├── middleware/       # Session cookie & RBAC (requireAuth, requireAdmin)
│   ├── routes/           # Endpoint REST /api/*
│   ├── app.ts            # Factory aplikasi Hono
│   ├── fullstack.ts      # Pembungkus static + API untuk server Node lokal & E2E
│   └── dev.ts            # Server lokal pengembangan
├── tests/                # Unit & integration tests (Vitest + PGlite)
├── .env.example          # Template environment variables
├── drizzle.config.ts     # Konfigurasi Drizzle Kit
├── package.json
├── SPEC.md               # Spesifikasi teknis arsitektur fullstack
└── vercel.json           # Konfigurasi routing & outputDirectory Vercel
```

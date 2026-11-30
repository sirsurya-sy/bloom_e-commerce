import { count, eq, like } from 'drizzle-orm';
import { hashPassword, uid } from '../lib/auth.js';
import type {
  DeliveryInfo,
  LocalizedText,
  OrderItemSnapshot,
  PaymentInfo,
  RecipientInfo,
  SenderInfo,
  TimelineEntry,
  TrackingInfo,
  TrackingLogEntry,
} from './schema.js';
import { coupons, orderItems, orders, products, reviews, users } from './schema.js';
import type { BloomDb } from './types.js';

const DAY = 86400000;

export function buildSeedProducts(now = Date.now()) {
  const raw = [
    {
      id: 'p01', feeling: 'love', type: 'bouquet', price: 385000, compareAt: 0, stock: 24, sold: 312, hue: [352, 15] as [number, number], petals: 5,
      badges: ['bestseller'], createdAt: now - 120 * DAY,
      name: { id: 'Bunga Mawar', en: 'Red Roses' },
      flowers: { id: 'Mawar merah segar berembun, daun hijau alami', en: 'Fresh dewy crimson red roses, natural green foliage' },
      meaning: { id: 'Ungkapan cinta yang tulus, hangat, dan penuh kasih.', en: 'A sincere expression of love, warmth, and devotion.' },
      desc: {
        id: 'Rangkaian bunga mawar merah segar pilihan dengan kelopak berembun dan dedaunan hijau alami. Cocok untuk anniversary, ulang tahun, maupun kejutan romantis.',
        en: 'Freshly cut crimson red roses with dewy velvet petals and natural green foliage. Ideal for anniversaries, birthdays, and heartfelt romantic surprises.',
      },
    },
    {
      id: 'p02', feeling: 'love', type: 'bouquet', price: 520000, compareAt: 590000, stock: 15, sold: 241, hue: [340, 355] as [number, number], petals: 6,
      badges: ['sale'], createdAt: now - 90 * DAY,
      name: { id: 'Bunga Mawar Pink', en: 'Pink Roses' },
      flowers: { id: 'Mawar pink segar, kuncup mawar, daun hijau', en: 'Fresh pink garden roses, rosebuds, green foliage' },
      meaning: { id: 'Kasih sayang lembut dan apresiasi yang manis.', en: 'Gentle affection and sweet appreciation.' },
      desc: {
        id: 'Bunga mawar pink segar yang bermekaran lembut dengan kelopak merah muda cerah dan kesegaran alami. Hadiah manis untuk menyatakan perhatian kepada orang tersayang.',
        en: 'Fresh pink garden roses blooming naturally in vibrant soft pink hues with delicate petals. A thoughtful gift to express gentle care and admiration.',
      },
    },
    {
      id: 'p03', feeling: 'gratitude', type: 'vase', price: 295000, compareAt: 0, stock: 30, sold: 198, hue: [45, 30] as [number, number], petals: 12,
      badges: ['bestseller'], createdAt: now - 150 * DAY,
      name: { id: 'Bunga Matahari', en: 'Sunflowers' },
      flowers: { id: 'Bunga matahari kuning segar, batang hijau alami, vas kaca bening', en: 'Fresh yellow sunflowers, crisp green stems, clear glass vase' },
      meaning: { id: 'Rasa terima kasih yang hangat bagai sinar matahari pagi.', en: 'Warm gratitude bright as morning sunshine.' },
      desc: {
        id: 'Enam tangkai bunga matahari segar berbatang hijau kokoh dalam vas kaca bening. Menghadirkan energi positif dan ucapan terima kasih yang ceria.',
        en: 'Six bright fresh sunflowers with sturdy green stems in a clear glass vase. Brings sunny optimism and heartfelt thanks for teachers, friends, or colleagues.',
      },
    },
    {
      id: 'p04', feeling: 'gratitude', type: 'bouquet', price: 345000, compareAt: 0, stock: 12, sold: 87, hue: [338, 12] as [number, number], petals: 6,
      badges: ['new'], createdAt: now - 8 * DAY,
      name: { id: 'Bunga Tulip', en: 'Pink Tulips' },
      flowers: { id: 'Tulip pink segar berembun, daun hijau segar', en: 'Fresh dewy pink tulips, crisp green leaves' },
      meaning: { id: 'Rasa syukur dan kebahagiaan yang sederhana namun anggun.', en: 'Simple, graceful gratitude and quiet joy.' },
      desc: {
        id: 'Buket bunga tulip merah muda segar berkilau embun pagi dengan daun hijau yang renyah. Pilihan elegan untuk mengucapkan terima kasih maupun hadiah spesial.',
        en: 'Fresh pink tulips glistening with morning dew and crisp green leaves. An understated, graceful arrangement for heartfelt thank-yous.',
      },
    },
    {
      id: 'p05', feeling: 'joy', type: 'bouquet', price: 275000, compareAt: 0, stock: 28, sold: 156, hue: [16, 355] as [number, number], petals: 14,
      badges: [] as string[], createdAt: now - 60 * DAY,
      name: { id: 'Bunga Gerbera', en: 'Gerbera Daisies' },
      flowers: { id: 'Gerbera oranye cerah, gerbera pink lembut, wrap kraft', en: 'Bright orange gerberas, soft pink gerberas, kraft wrap' },
      meaning: { id: 'Keceriaan dan semangat positif yang langsung menular.', en: 'Lively cheer and bright positive energy.' },
      desc: {
        id: 'Rangkaian bunga gerbera segar berwarna oranye cerah dan merah muda lembut. Sempurna untuk ulang tahun, perayaan kecil, atau mencerahkan suasana hati.',
        en: 'Freshly bloomed orange and soft pink gerbera daisies brimming with color. Perfect for birthdays, celebrations, and brightening any day.',
      },
    },
    {
      id: 'p06', feeling: 'joy', type: 'bouquet', price: 330000, compareAt: 0, stock: 18, sold: 134, hue: [205, 225] as [number, number], petals: 4,
      badges: [] as string[], createdAt: now - 45 * DAY,
      name: { id: 'Bunga Hydrangea', en: 'Blue Hydrangeas' },
      flowers: { id: 'Hydrangea biru langit segar berembun', en: 'Fresh dewy sky-blue hydrangeas' },
      meaning: { id: 'Ketenangan lembut bagai langit biru yang cerah.', en: 'Gentle serenity like clear blue afternoon skies.' },
      desc: {
        id: 'Kelopak bunga hydrangea biru langit segar yang mekar penuh dengan butiran embun alami. Memberi nuansa sejuk, damai, dan manis dalam setiap rangkaian.',
        en: 'Full-bloom sky-blue hydrangea clusters accented with crisp morning dew. Brings a peaceful, refreshing splash of pastel blue.',
      },
    },
    {
      id: 'p07', feeling: 'care', type: 'basket', price: 310000, compareAt: 0, stock: 20, sold: 72, hue: [55, 95] as [number, number], petals: 16,
      badges: [] as string[], createdAt: now - 70 * DAY,
      name: { id: 'Bunga Chamomile', en: 'Chamomile' },
      flowers: { id: 'Chamomile putih segar, daun hijau, keranjang rotan anyam', en: 'Fresh white chamomile daisies, green stems, woven basket' },
      meaning: { id: 'Perhatian hangat untuk mendoakan ketenangan dan kesembuhan.', en: 'Gentle care wishing warmth, comfort, and recovery.' },
      desc: {
        id: 'Keranjang rotan anyam penuh bunga chamomile putih segar dengan pusat kuning cerah. Hadiah penuh perhatian untuk menyemangati orang tersayang.',
        en: 'A charming woven basket overflowing with crisp white chamomile flowers. A thoughtful, soothing gift to lift a loved one\'s spirits.',
      },
    },
    {
      id: 'p08', feeling: 'care', type: 'bouquet', price: 285000, compareAt: 0, stock: 22, sold: 95, hue: [270, 285] as [number, number], petals: 8,
      badges: ['new'], createdAt: now - 5 * DAY,
      name: { id: 'Bunga Lavender', en: 'Lavender' },
      flowers: { id: 'Lavender ungu segar mekar, batang hijau alami', en: 'Fresh blooming purple lavender, living green stems' },
      meaning: { id: 'Ketenangan hati dan perhatian yang selalu terjaga.', en: 'Calm reassurance and quiet affection.' },
      desc: {
        id: 'Tangkai bunga lavender ungu segar yang baru dipetik dengan batang hijau alami dan aroma botani yang menenangkan.',
        en: 'Freshly harvested blooming purple lavender spikes on vibrant green stems with a soothing botanical fragrance.',
      },
    },
    {
      id: 'p09', feeling: 'celebration', type: 'vase', price: 750000, compareAt: 0, stock: 8, sold: 64, hue: [110, 45] as [number, number], petals: 6,
      badges: ['bestseller'], createdAt: now - 100 * DAY,
      name: { id: 'Bunga Anggrek', en: 'White Orchids' },
      flowers: { id: 'Anggrek bulan putih segar, kuncup hijau, tangkai alami', en: 'Fresh white phalaenopsis orchids, green buds, natural stems' },
      meaning: { id: 'Keanggunan istimewa untuk merayakan pencapaian besar.', en: 'Graceful elegance for grand celebrations and milestones.' },
      desc: {
        id: 'Bunga anggrek putih segar dengan semburat kuning lembut di pusat kelopak. Pilihan berkelas untuk pembukaan usaha, selamat sukses, atau pajangan ruang tamu.',
        en: 'Crisp white phalaenopsis orchids blooming on graceful arching stems. A refined choice for grand openings, congratulations, and elegant interiors.',
      },
    },
    {
      id: 'p10', feeling: 'celebration', type: 'bouquet', price: 360000, compareAt: 420000, stock: 26, sold: 178, hue: [345, 25] as [number, number], petals: 5,
      badges: ['sale'], createdAt: now - 30 * DAY,
      name: { id: 'Bunga Anyelir', en: 'Pink Carnations' },
      flowers: { id: 'Anyelir pink muda segar, daun hijau, wrap putih bersih', en: 'Fresh blush-pink carnations, green foliage, crisp white wrap' },
      meaning: { id: 'Kebanggaan dan rasa kagum yang tulus.', en: 'Sincere admiration and proud celebration.' },
      desc: {
        id: 'Rangkaian bunga anyelir pink muda segar berkelopak lembut dalam balutan kertas putih bersih. Manis untuk wisuda, Hari Ibu, maupun ucapan selamat.',
        en: 'Fresh pastel pink carnations with ruffled petals wrapped in crisp white paper. Lovely for graduations, Mother\'s Day, and warm congratulations.',
      },
    },
    {
      id: 'p11', feeling: 'sympathy', type: 'vase', price: 650000, compareAt: 0, stock: 10, sold: 41, hue: [165, 80] as [number, number], petals: 6,
      badges: [] as string[], createdAt: now - 110 * DAY,
      name: { id: 'Bunga Lily Putih', en: 'White Lilies' },
      flowers: { id: 'Lily putih segar bermekaran, kuncup hijau, vas keramik', en: 'Fresh blooming white lilies, green buds, ceramic vase' },
      meaning: { id: 'Doa tulus, kesucian hati, dan ketenangan di saat haru.', en: 'Sincere prayers, purity, and comforting peace.' },
      desc: {
        id: 'Bunga lily putih krem segar yang bermekaran anggun dalam vas keramik. Ungkapan simpati, doa, dan penghormatan yang tenang dan tulus.',
        en: 'Freshly blooming creamy-white lilies and buds styled in a textured ceramic vase. A graceful, respectful tribute of sympathy and peace.',
      },
    },
    {
      id: 'p12', feeling: 'sympathy', type: 'bouquet', price: 420000, compareAt: 0, stock: 14, sold: 53, hue: [150, 200] as [number, number], petals: 5,
      badges: [] as string[], createdAt: now - 80 * DAY,
      name: { id: 'Bunga Mawar Putih', en: 'White Roses' },
      flowers: { id: 'Mawar putih segar berembun, daun mawar hijau pekat', en: 'Fresh dewy white roses, deep emerald leaves' },
      meaning: { id: 'Ketulusan, penghormatan, dan kenangan yang suci.', en: 'Sincerity, honor, and pure remembrance.' },
      desc: {
        id: 'Bunga mawar putih segar berembun pagi dengan dedaunan hijau pekat. Sederhana, bersih, dan penuh makna untuk mengenang serta menghormati.',
        en: 'Pure white garden roses glistened with morning dew and rich emerald leaves. Simple, sincere, and deeply respectful.',
      },
    },
    {
      id: 'p13', feeling: 'love', type: 'box', price: 480000, compareAt: 0, stock: 9, sold: 66, hue: [345, 25] as [number, number], petals: 10,
      badges: ['new'], createdAt: now - 3 * DAY,
      name: { id: 'Bunga Peony', en: 'Pink Peonies' },
      flowers: { id: 'Peony pink koral segar mekar penuh, kuncup peony, flower box', en: 'Fresh full-bloom coral-pink peonies, fresh buds, flower box' },
      meaning: { id: 'Romantisme hangat dan kasih sayang penuh keindahan.', en: 'Warm romance and abundant affection.' },
      desc: {
        id: 'Bunga peony pink koral segar yang bermekaran penuh dengan pusat keemasan dalam sajian presentation box. Hadiah romantis yang langsung mencuri hati.',
        en: 'Luminous freshly bloomed coral-pink peonies with golden centers curated in a presentation box. A showstopping romantic gesture.',
      },
    },
    {
      id: 'p14', feeling: 'joy', type: 'bouquet', price: 260000, compareAt: 0, stock: 0, sold: 120, hue: [350, 25] as [number, number], petals: 7,
      badges: [] as string[], createdAt: now - 55 * DAY,
      name: { id: 'Bunga Ranunculus', en: 'Ranunculus' },
      flowers: { id: 'Ranunculus pink-krem berlapis kelopak, aksen waxflower', en: 'Layered blush & ivory ranunculus blooms, waxflower accents' },
      meaning: { id: 'Pesona lembut yang menghadirkan senyum hangat.', en: 'Delicate charm bringing a warm, bright smile.' },
      desc: {
        id: 'Bunga ranunculus segar berlapis ratusan kelopak lembut bernuansa blush dan putih gading. Hadiah manis penuh pesona untuk momen bahagia sehari-hari.',
        en: 'Freshly cut blush and ivory ranunculus swirls with hundreds of delicate petals. A charming, bright arrangement for everyday joy.',
      },
    },
  ];

  return raw.map((p, idx) => ({
    ...p,
    sku: `BLM-${String(idx + 1).padStart(3, '0')}`,
    sizePrices: null,
    image: `assets/products/${p.id}_converted.webp`,
    images: [] as string[],
    dimensions: '± 42 × 32 cm',
    careTips: {
      id: 'Ganti air bersih tiap 2 hari, potong ujung batang miring 1–2 cm, dan jauhkan dari sinar matahari langsung.',
      en: 'Refresh clean water every 2 days, trim stems diagonally by 1–2 cm, and keep away from direct sunlight.',
    },
    active: true,
  }));
}

export const DEFAULT_COUPONS = [
  { code: 'BLOOM10', type: 'percent', value: 10, min: 0, active: true, label: { id: 'Diskon 10%', en: '10% off' } },
  { code: 'FIRSTBLOOM', type: 'fixed', value: 50000, min: 300000, active: true, label: { id: 'Potongan Rp50.000 (min. Rp300.000)', en: 'Rp50,000 off (min. Rp300,000)' } },
  { code: 'FREESHIP', type: 'shipping', value: 0, min: 0, active: true, label: { id: 'Gratis ongkir', en: 'Free delivery' } },
];

export function buildSeedReviews(now = Date.now()) {
  const entries: Array<[string, string, number, LocalizedText, LocalizedText, number, number]> = [
    ['p01', 'Nadia Putri', 5, { id: 'Cantik banget!', en: 'So beautiful!' }, { id: 'Pacarku langsung terharu. Mawar merahnya segar dan wanginya lembut. Packaging rapi sekali.', en: 'My partner was moved instantly. Fresh red roses with a lovely scent. Very neat packaging.' }, 6, 8],
    ['p01', 'Raka Pratama', 5, { id: 'Sesuai foto', en: 'Just like the photo' }, { id: 'Pengiriman tepat waktu, kurir ramah. Pasti pesan lagi untuk anniversary.', en: 'On-time delivery, friendly courier. Will definitely order again for our anniversary.' }, 14, 5],
    ['p01', 'Salsa A.', 4, { id: 'Segar sekali', en: 'So fresh' }, { id: 'Kelopaknya masih berembun pagi dan kokoh, manis sekali.', en: 'Still dewy and crisp, really lovely.' }, 30, 3],
    ['p02', 'Dimas H.', 5, { id: 'Mewah dan segar', en: 'Lush and fresh' }, { id: 'Mawar pink-nya segar dan kelopaknya penuh. Worth it!', en: 'Fresh full pink roses. Totally worth it!' }, 4, 6],
    ['p02', 'Intan', 5, { id: 'Lamaran sukses!', en: 'Proposal success!' }, { id: 'Dia bilang iya! Terima kasih Bloom sudah jadi bagian momen kami.', en: 'She said yes! Thank you Bloom for being part of our moment.' }, 21, 11],
    ['p03', 'Bu Ratna', 5, { id: 'Untuk guru tersayang', en: 'For a beloved teacher' }, { id: 'Murid-murid memberikan ini di hari guru, bunga mataharinya sangat ceria dan segar.', en: 'My students gave this on Teachers\' Day — the sunflowers are so cheerful and fresh.' }, 9, 7],
    ['p03', 'Kevin', 4, { id: 'Ceria', en: 'Cheerful' }, { id: 'Bunga mataharinya besar dan batangnya kokoh di vas.', en: 'Big sunflowers with strong fresh stems in the vase.' }, 40, 2],
    ['p05', 'Alya', 5, { id: 'Bikin senyum', en: 'Made me smile' }, { id: 'Gerbera oranye dan pink-nya cerah sekali, sahabatku suka.', en: 'So vibrant and bright, my best friend loved it.' }, 12, 4],
    ['p06', 'Fajar', 5, { id: 'Menenangkan', en: 'Calming' }, { id: 'Hydrangea-nya segar sekali dan tahan seminggu lebih.', en: 'The hydrangea was super fresh and lasted over a week.' }, 18, 6],
    ['p09', 'PT Senja Abadi', 5, { id: 'Anggun', en: 'Graceful' }, { id: 'Dipesan untuk grand opening kantor, anggrek putihnya dipuji semua tamu.', en: 'Ordered for our office grand opening, every guest admired the white orchids.' }, 25, 9],
    ['p10', 'Maya', 5, { id: 'Wisuda jadi spesial', en: 'Made graduation special' }, { id: 'Adik saya senang sekali dapat bunga anyelir pink, fotonya jadi cantik.', en: 'My sister loved the pink carnations, the photos came out beautiful.' }, 33, 5],
    ['p11', 'Keluarga Wijaya', 5, { id: 'Penuh hormat', en: 'Respectful' }, { id: 'Terima kasih atas pelayanan yang cepat dan rangkaian lily putih yang indah.', en: 'Thank you for the fast service and serene white lily arrangement.' }, 50, 4],
    ['p13', 'Clara', 5, { id: 'Peony impian', en: 'Dream peonies' }, { id: 'Akhirnya nemu peony segar bermekaran! Kotaknya juga premium.', en: 'Finally found fresh blooming peonies! The box feels premium too.' }, 2, 10],
    ['p08', 'Rina', 4, { id: 'Wangi alami', en: 'Natural fragrance' }, { id: 'Lavender segarnya harum dan memenuhi kamar. Suka!', en: 'The fresh lavender scent fills the room. Love it!' }, 3, 4],
    ['p04', 'Yusuf', 5, { id: 'Segar berembun', en: 'Fresh and dewy' }, { id: 'Tulip pink-nya datang masih segar berembun dan mekar cantik.', en: 'The pink tulips arrived fresh with dew and bloomed beautifully.' }, 5, 7],
  ];

  return entries.map((r, i) => ({
    id: `r${i + 1}`,
    productId: r[0],
    userId: null,
    userName: r[1],
    rating: r[2],
    title: r[3],
    text: r[4],
    createdAt: now - r[5] * DAY,
    helpful: r[6],
    verified: true,
  }));
}

export function buildSeedOrders(customerId: string, seededProducts: ReturnType<typeof buildSeedProducts>, now = Date.now()) {
  const statuses = ['delivered', 'delivered', 'delivered', 'shipped', 'processing', 'paid', 'delivered', 'cancelled', 'delivered', 'delivered', 'awaiting_payment', 'delivered'];
  const methods: PaymentInfo['method'][] = ['bank', 'ewallet', 'qris', 'card', 'cod'];
  const couriers = [
    { name: 'Bima Pratama', phone: '0812-8840-1920', vehicle: 'Bloom Chilled Van · B 1942 BLM', rating: '4.9' },
    { name: 'Rendi Wijaya', phone: '0813-7721-4055', vehicle: 'Bloom Express Van · B 2718 FLR', rating: '4.9' },
    { name: 'Dimas Anggara', phone: '0811-9450-3318', vehicle: 'Floral Cold-Box Motor · B 4810 BL', rating: '4.8' },
  ];
  const names = ['Ayu Lestari', 'Budi Santoso', 'Citra Dewi', 'Dian Permata', 'Eka Saputra', 'Farah Nabila'];
  const senders = ['Nadia Kusuma', 'Raka Pratama', 'Sinta Mahendra', 'Hendrik Tanoto', 'Clara Wijaya', 'Fajar Ramadhan'];
  const statusTexts: Record<string, LocalizedText> = {
    awaiting_payment: { id: 'Menunggu konfirmasi pembayaran dari pelanggan.', en: 'Awaiting customer payment confirmation.' },
    paid: { id: 'Pembayaran terverifikasi — pesanan masuk antrean Bloom Studio.', en: 'Payment verified — order queued at Bloom Studio.' },
    processing: { id: 'Florist sedang merangkai bunga segar & menulis kartu ucapan.', en: 'Florist is arranging fresh blooms & preparing your card.' },
    shipped: { id: 'Kurir sedang dalam perjalanan mengantarkan rangkaian bunga.', en: 'Courier is on the way delivering your floral arrangement.' },
    delivered: { id: 'Paket bunga telah diterima oleh penerima di lokasi tujuan.', en: 'Floral parcel has been delivered to recipient at destination.' },
    cancelled: { id: 'Pesanan dibatalkan.', en: 'Order has been cancelled.' },
  };

  return statuses.map((status, i) => {
    const p1 = seededProducts[(i * 3) % seededProducts.length];
    const p2 = seededProducts[(i * 5 + 2) % seededProducts.length];
    const items: OrderItemSnapshot[] = [
      { productId: p1.id, name: p1.name, price: p1.price, qty: 1, size: 'm', image: p1.image, note: '' },
    ];
    if (i % 3 === 0) {
      items.push({ productId: p2.id, name: p2.name, price: p2.price, qty: 1, size: 's', image: p2.image, note: '' });
    }
    const subtotal = items.reduce((s, it) => s + it.price * it.qty, 0);
    const shipping = subtotal >= 500000 ? 0 : 25000;
    const createdAt = Math.round(now - (i * 1.3 + 0.5) * DAY);
    const flow = ['awaiting_payment', 'paid', 'processing', 'shipped', 'delivered'];
    const idx = status === 'cancelled' ? 0 : flow.indexOf(status);
    const timeline: TimelineEntry[] = flow.slice(0, idx + 1).map((s, k) => ({ status: s, at: createdAt + k * 3 * 3600000 }));
    if (status === 'cancelled') timeline.push({ status: 'cancelled', at: createdAt + 3600000 });
    const trackingLogs: TrackingLogEntry[] = timeline.map((step) => ({
      status: step.status,
      note: statusTexts[step.status] ?? statusTexts.paid,
      location: {
        id: step.status === 'delivered' ? 'Jakarta Selatan (Tiba)' : step.status === 'shipped' ? 'Dalam Pengiriman Kurir' : 'Bloom Studio · Kemang',
        en: step.status === 'delivered' ? 'South Jakarta (Arrived)' : step.status === 'shipped' ? 'On Courier Route' : 'Bloom Studio · Kemang',
      },
      at: step.at,
    }));

    const id = `BLM${String(240000 + i * 137).slice(-6)}${String.fromCharCode(65 + i)}`;
    const resi = `BLM-${i % 4 === 1 ? 'EXP' : 'REG'}-${id.slice(3)}`;
    const courier = couriers[i % couriers.length];
    const etaAt = status === 'delivered' ? timeline[timeline.length - 1].at : createdAt + (idx + 2) * 3 * 3600000 + 2700000;
    const delivery: DeliveryInfo = {
      method: i % 4 === 1 ? 'express' : 'regular',
      date: new Date(createdAt + DAY).toISOString().slice(0, 10),
      slot: '09-12',
    };
    const payment: PaymentInfo = {
      method: methods[i % methods.length],
      channel: '',
      status: idx >= 1 ? 'paid' : status === 'cancelled' ? 'expired' : 'pending',
      expiresAt: createdAt + DAY,
      paidAt: idx >= 1 ? createdAt + 3600000 : null,
      ref: `BLM-SEED-${id.slice(3)}`,
    };
    const recipient: RecipientInfo = {
      name: names[i % names.length],
      phone: `0812${String(1000000 + i * 4321).slice(0, 7)}`,
      address: `Jl. Melati No. ${i + 3}`,
      city: 'Jakarta Selatan',
      postal: `12${100 + i}`,
      note: '',
    };
    const sender: SenderInfo = { name: senders[i % senders.length], anonymous: false };
    const tracking: TrackingInfo = {
      resi,
      courier,
      displayEtaAt: etaAt,
      deliveredAt: status === 'delivered' ? timeline[timeline.length - 1].at : null,
      currentNote: statusTexts[status],
      currentLocation: trackingLogs[trackingLogs.length - 1].location,
      lastUpdateAt: trackingLogs[trackingLogs.length - 1].at,
    };

    return {
      order: {
        id,
        userId: customerId,
        resi,
        idempotencyKey: null,
        subtotal,
        shipping,
        discount: 0,
        total: subtotal + shipping,
        coupon: null,
        recipient,
        sender,
        cardMessage: '',
        delivery,
        payment,
        tracking,
        trackingLogs,
        trackingSchedule: [],
        timeline,
        manualHold: true,
        seeded: true,
        status,
        createdAt,
      },
      items,
    };
  });
}

export interface SeedOptions {
  adminEmail?: string;
  adminName?: string;
  adminPassword?: string;
  includeSampleOrders?: boolean;
  syncAdminPassword?: boolean;
}

export async function seedDatabase(db: BloomDb, options: SeedOptions = {}) {
  const now = Date.now();
  const existingProducts = await db.select({ total: count() }).from(products);
  const hasProducts = Number(existingProducts[0]?.total ?? 0) > 0;

  if (hasProducts) {
    const legacyProducts = await db
      .select({ id: products.id, image: products.image, images: products.images })
      .from(products)
      .where(like(products.image, 'assets/products/p%.jpg'));
    for (const prod of legacyProducts) {
      const nextImage = prod.image.replace(/^(assets\/products\/p\d+)\.jpg$/i, '$1_converted.webp');
      const nextImages = (prod.images ?? []).map((src) =>
        src.replace(/^(assets\/products\/p\d+)\.jpg$/i, '$1_converted.webp')
      );
      if (
        nextImage !== prod.image ||
        nextImages.some((src, idx) => src !== (prod.images ?? [])[idx])
      ) {
        await db
          .update(products)
          .set({ image: nextImage, images: nextImages })
          .where(eq(products.id, prod.id));
      }
    }

    const legacyItems = await db
      .select({ id: orderItems.id, image: orderItems.image })
      .from(orderItems)
      .where(like(orderItems.image, 'assets/products/p%.jpg'));
    for (const item of legacyItems) {
      const nextImage = item.image.replace(/^(assets\/products\/p\d+)\.jpg$/i, '$1_converted.webp');
      if (nextImage !== item.image) {
        await db.update(orderItems).set({ image: nextImage }).where(eq(orderItems.id, item.id));
      }
    }
  }

  if (!hasProducts) {
    const seededProducts = buildSeedProducts(now);
    const seededReviews = buildSeedReviews(now);

    await db.transaction(async (tx) => {
      await tx.insert(products).values(seededProducts).onConflictDoNothing();
      await tx.insert(coupons).values(DEFAULT_COUPONS).onConflictDoNothing();
      await tx.insert(reviews).values(seededReviews).onConflictDoNothing();

      if (options.includeSampleOrders !== false) {
        const seedCustomerId = 'u_nadia_seed';
        await tx
          .insert(users)
          .values({
            id: seedCustomerId,
            name: 'Nadia Kusuma',
            email: 'nadia.seed@bloom.internal',
            phone: '081299990001',
            passwordHash: hashPassword(uid('disabled_')),
            role: 'customer',
            address: null,
            createdAt: now - 150 * DAY,
          })
          .onConflictDoNothing();

        const seededOrders = buildSeedOrders(seedCustomerId, seededProducts, now);
        for (const entry of seededOrders) {
          await tx.insert(orders).values(entry.order).onConflictDoNothing();
          await tx
            .insert(orderItems)
            .values(
              entry.items.map((it, idx) => ({
                id: `${entry.order.id}_it_${idx + 1}`,
                orderId: entry.order.id,
                productId: it.productId,
                name: it.name,
                price: it.price,
                qty: it.qty,
                size: it.size,
                image: it.image,
                note: it.note,
              }))
            )
            .onConflictDoNothing();
        }
      }
    });
  }

  const adminPassword = options.adminPassword ?? process.env.ADMIN_PASSWORD;
  if (adminPassword && adminPassword.length >= 6) {
    const email = (options.adminEmail ?? process.env.ADMIN_EMAIL ?? 'admin@bloom.id').trim().toLowerCase();
    const name = (options.adminName ?? process.env.ADMIN_NAME ?? 'Admin Bloom').trim();
    const existingAdmin = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.role, 'admin'))
      .limit(1);
    if (existingAdmin.length === 0) {
      await db
        .insert(users)
        .values({
          id: 'u_admin',
          name,
          email,
          phone: '081200000000',
          passwordHash: hashPassword(adminPassword),
          role: 'admin',
          address: null,
          createdAt: now - 200 * DAY,
        })
        .onConflictDoNothing();
    } else if (options.syncAdminPassword) {
      await db
        .update(users)
        .set({
          email,
          name,
          passwordHash: hashPassword(adminPassword),
        })
        .where(eq(users.id, existingAdmin[0].id));
    }
  }
}

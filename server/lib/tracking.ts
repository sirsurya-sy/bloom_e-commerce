import type {
  CourierInfo,
  DeliveryInfo,
  LocalizedText,
  PaymentInfo,
  RecipientInfo,
  TimelineEntry,
  TrackingInfo,
  TrackingLogEntry,
  TrackingScheduleItem,
} from '../db/schema.js';

export const COURIERS: CourierInfo[] = [
  { name: 'Bima Pratama', phone: '0812-8840-1920', vehicle: 'Bloom Chilled Van · B 1942 BLM', rating: '4.9' },
  { name: 'Rendi Wijaya', phone: '0813-7721-4055', vehicle: 'Bloom Express Van · B 2718 FLR', rating: '4.9' },
  { name: 'Dimas Anggara', phone: '0811-9450-3318', vehicle: 'Floral Cold-Box Motor · B 4810 BL', rating: '4.8' },
  { name: 'Arif Hidayat', phone: '0856-9120-6642', vehicle: 'Bloom Chilled Van · B 3507 BLM', rating: '5.0' },
];

export function makeResi(orderId: string, method: string): string {
  const prefix = method === 'express' ? 'EXP' : method === 'pickup' ? 'PKP' : 'REG';
  return `BLM-${prefix}-${orderId.replace(/^BLM/, '')}`;
}

function localDateStr(ts = Date.now()): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function computeEtaAt(delivery: DeliveryInfo, baseTs = Date.now()): number {
  const method = delivery.method || 'regular';
  if (method === 'express') return baseTs + 45 * 60000;
  if (method === 'pickup') return baseTs + 35 * 60000;
  if (delivery.date && delivery.date > localDateStr(baseTs)) {
    const slotHour = delivery.slot === '17-20' ? 18 : delivery.slot === '13-16' ? 14 : 11;
    const d = new Date(`${delivery.date}T00:00:00`);
    if (!Number.isNaN(d.getTime())) {
      d.setHours(slotHour, 30, 0, 0);
      return d.getTime();
    }
  }
  return baseTs + 150 * 60000;
}

export function buildScheduleForOrder(
  delivery: DeliveryInfo,
  recipient: RecipientInfo,
  courier: CourierInfo,
  baseTs: number
): TrackingScheduleItem[] {
  const method = delivery.method || 'regular';
  const city = recipient.city || 'Jakarta';
  const addr = recipient.address || city;
  const recipientName = recipient.name || 'Penerima';

  if (method === 'pickup') {
    return [
      {
        offsetMs: 20000,
        status: 'processing',
        done: false,
        note: {
          id: 'Florist Bloom Studio sedang merangkai bunga pilihan & menulis kartu ucapanmu.',
          en: 'Bloom Studio florist is arranging your fresh flowers & greeting card.',
        },
        location: { id: 'Workshop Florist · Kemang', en: 'Florist Studio · Kemang' },
      },
      {
        offsetMs: 42000,
        status: 'processing',
        done: false,
        note: {
          id: 'Rangkaian selesai dikemas di ruang sejuk & siap diambil di konter Bloom Studio.',
          en: 'Bouquet arranged and chilled, ready for pickup at Bloom Studio counter.',
        },
        location: { id: 'Konter Ambil Bloom Studio', en: 'Bloom Studio Pickup Counter' },
      },
      {
        offsetMs: 68000,
        status: 'delivered',
        done: false,
        note: {
          id: `Pesanan telah diambil oleh ${recipientName} di Bloom Studio Jakarta.`,
          en: `Order picked up by ${recipientName} at Bloom Studio Jakarta.`,
        },
        location: { id: 'Bloom Studio Jakarta (Selesai)', en: 'Bloom Studio Jakarta (Completed)' },
      },
    ].map((c) => ({ ...c, at: baseTs + c.offsetMs }));
  }

  return [
    {
      offsetMs: 20000,
      status: 'processing',
      done: false,
      note: {
        id: 'Florist kami sedang merangkai bunga segar & menyiapkan kartu ucapan personal.',
        en: 'Our florist is arranging fresh flowers & preparing your personal card.',
      },
      location: { id: 'Workshop Bloom Studio · Kemang', en: 'Bloom Studio Workshop · Kemang' },
    },
    {
      offsetMs: 44000,
      status: 'processing',
      done: false,
      note: {
        id: `Rangkaian lulus pengecekan kesegaran, dikemas aman, & diserahkan ke kurir ${courier.name}.`,
        en: `Quality-checked, neatly packed with hydration wrap, & handed to courier ${courier.name}.`,
      },
      location: { id: 'Pos Pengiriman Bloom Studio', en: 'Bloom Studio Dispatch' },
    },
    {
      offsetMs: 68000,
      status: 'shipped',
      done: false,
      note: {
        id: `Kurir ${courier.name} (${courier.vehicle}) sedang berangkat mengantar paket ke ${city}.`,
        en: `Courier ${courier.name} (${courier.vehicle}) is on the way toward ${city}.`,
      },
      location: { id: `Dalam Perjalanan · Menuju ${city}`, en: `In Transit · Heading to ${city}` },
    },
    {
      offsetMs: 94000,
      status: 'shipped',
      done: false,
      note: {
        id: `Kurir sudah dekat di sekitar area ${addr} (±500m). Mohon pastikan penerima siap.`,
        en: `Courier is approaching ${addr} (±500m away). Please keep recipient available.`,
      },
      location: { id: `Area Tujuan · ${city}`, en: `Near Destination · ${city}` },
    },
    {
      offsetMs: 120000,
      status: 'delivered',
      done: false,
      note: {
        id: `Paket bunga telah diterima oleh ${recipientName} di ${addr}.`,
        en: `Floral parcel delivered to ${recipientName} at ${addr}.`,
      },
      location: { id: `${city} (Tiba)`, en: `${city} (Delivered)` },
    },
  ].map((c) => ({ ...c, at: baseTs + c.offsetMs }));
}

export function initTrackingState(params: {
  orderId: string;
  delivery: DeliveryInfo;
  recipient: RecipientInfo;
  existingCourier?: CourierInfo;
  existingResi?: string;
  existingLogs?: TrackingLogEntry[];
  status: string;
  baseTs: number;
  startProcessing: boolean;
}) {
  const courier =
    params.existingCourier ?? COURIERS[Math.floor(Math.random() * COURIERS.length)];
  const initialNote: LocalizedText = params.startProcessing
    ? {
        id: 'Pesanan COD dikonfirmasi — florist mulai menyiapkan rangkaian bungamu.',
        en: 'COD order confirmed — florist has started preparing your bouquet.',
      }
    : {
        id: 'Pembayaran terverifikasi — pesanan diteruskan ke meja florist Bloom Studio.',
        en: 'Payment verified — order queued at Bloom Studio florist bench.',
      };
  const initialLoc: LocalizedText = {
    id: 'Bloom Studio · Jakarta Selatan',
    en: 'Bloom Studio · South Jakarta',
  };

  const tracking: TrackingInfo = {
    resi: params.existingResi || makeResi(params.orderId, params.delivery.method),
    courier,
    displayEtaAt: computeEtaAt(params.delivery, params.baseTs),
    deliveredAt: null,
    currentNote: initialNote,
    currentLocation: initialLoc,
    lastUpdateAt: params.baseTs,
  };

  const trackingLogs: TrackingLogEntry[] = [
    ...(params.existingLogs ?? []),
    { status: params.status, note: initialNote, location: initialLoc, at: params.baseTs },
  ];
  const trackingSchedule = buildScheduleForOrder(
    params.delivery,
    params.recipient,
    courier,
    params.baseTs
  );

  return { tracking, trackingLogs, trackingSchedule };
}

export interface SyncableOrder {
  id: string;
  status: string;
  manualHold: boolean;
  payment: PaymentInfo;
  tracking: TrackingInfo;
  trackingLogs: TrackingLogEntry[];
  trackingSchedule: TrackingScheduleItem[];
  timeline: TimelineEntry[];
}

export function evaluateOrderProgress(
  order: SyncableOrder,
  now = Date.now()
): { changed: boolean; expiredNow: boolean } {
  let changed = false;
  let expiredNow = false;

  const expiresAt = order.payment.expiresAt;
  if (
    order.status === 'awaiting_payment' &&
    expiresAt &&
    now > expiresAt
  ) {
    order.status = 'cancelled';
    order.payment = { ...order.payment, status: 'expired' };
    const note: LocalizedText = {
      id: 'Pesanan dibatalkan otomatis karena melewati batas waktu pembayaran.',
      en: 'Order automatically cancelled due to expired payment window.',
    };
    const loc: LocalizedText = { id: 'Sistem Bloom', en: 'Bloom System' };
    order.timeline = [...order.timeline, { status: 'cancelled', at: expiresAt, note: 'expired' }];
    order.trackingLogs = [...order.trackingLogs, { status: 'cancelled', note, location: loc, at: expiresAt }];
    order.tracking = { ...order.tracking, currentNote: note, lastUpdateAt: expiresAt };
    changed = true;
    expiredNow = true;
  }

  if (
    !order.manualHold &&
    Array.isArray(order.trackingSchedule) &&
    ['paid', 'processing', 'shipped'].includes(order.status)
  ) {
    const schedule = order.trackingSchedule.map((cp) => ({ ...cp }));
    for (const cp of schedule) {
      if (!cp.done && cp.at <= now) {
        cp.done = true;
        if (order.status !== cp.status) {
          order.status = cp.status;
          order.timeline = [...order.timeline, { status: cp.status, at: cp.at }];
        }
        order.trackingLogs = [
          ...order.trackingLogs,
          { status: cp.status, note: cp.note, location: cp.location, at: cp.at },
        ];
        order.tracking = {
          ...order.tracking,
          currentNote: cp.note,
          currentLocation: cp.location,
          lastUpdateAt: cp.at,
          ...(cp.status === 'delivered' ? { deliveredAt: cp.at } : {}),
        };
        if (cp.status === 'delivered' && order.payment.status === 'cod') {
          order.payment = { ...order.payment, status: 'paid', paidAt: cp.at };
        }
        changed = true;
      }
    }
    if (changed) {
      order.trackingSchedule = schedule;
    }
  }

  return { changed, expiredNow };
}

import type { LocalizedText, SizePrices } from '../db/schema.js';

export const SIZES = [
  { id: 's' as const, add: -50000, stems: { id: '± 7 tangkai', en: '± 7 stems' } },
  { id: 'm' as const, add: 0, stems: { id: '± 12 tangkai', en: '± 12 stems' } },
  { id: 'l' as const, add: 150000, stems: { id: '± 20 tangkai', en: '± 20 stems' } },
];

export const DELIVERY = [
  {
    id: 'regular' as const,
    price: 25000,
    freeOver: 500000,
    icon: 'local_shipping',
    label: { id: 'Reguler (hari yang dipilih)', en: 'Regular (selected day)' },
    eta: { id: 'Pilih slot waktu', en: 'Choose a time slot' },
  },
  {
    id: 'express' as const,
    price: 45000,
    freeOver: 0,
    icon: 'bolt',
    label: { id: 'Express 3 Jam', en: '3-Hour Express' },
    eta: { id: 'Tiba dalam 3 jam', en: 'Arrives within 3 hours' },
  },
  {
    id: 'pickup' as const,
    price: 0,
    freeOver: 0,
    icon: 'storefront',
    label: { id: 'Ambil di Toko', en: 'Store Pickup' },
    eta: { id: 'Bloom Studio, Jakarta', en: 'Bloom Studio, Jakarta' },
  },
];

export const PAYMENT_METHODS = ['bank', 'ewallet', 'qris', 'card', 'cod'] as const;
export const FEELINGS = ['love', 'gratitude', 'joy', 'care', 'celebration', 'sympathy'] as const;
export const TYPES = ['bouquet', 'box', 'vase', 'basket'] as const;
export const FLOW = ['awaiting_payment', 'paid', 'processing', 'shipped', 'delivered'] as const;

export function priceForSize(
  product: { price: number; sizePrices: SizePrices | null },
  sizeId: string
): number {
  const sp = product.sizePrices;
  if (sp && (sizeId === 's' || sizeId === 'm' || sizeId === 'l')) {
    const custom = Number(sp[sizeId]);
    if (custom > 0) return Math.round(custom);
  }
  const size = SIZES.find((s) => s.id === sizeId) ?? SIZES[1];
  return Math.max(0, Math.round(product.price + size.add));
}

export interface CouponRecord {
  code: string;
  type: string;
  value: number;
  min: number;
  active: boolean;
  label: LocalizedText;
}

export function validateCouponRecord(
  coupon: CouponRecord | undefined | null,
  subtotal: number
):
  | { ok: true; code: string; type: string; discount: number; label: LocalizedText }
  | { ok: false; error: 'invalid' | 'min'; min?: number } {
  if (!coupon || coupon.active === false) {
    return { ok: false, error: 'invalid' };
  }
  if (subtotal < (coupon.min || 0)) {
    return { ok: false, error: 'min', min: coupon.min };
  }
  const discount =
    coupon.type === 'percent'
      ? Math.round((subtotal * coupon.value) / 100)
      : coupon.type === 'fixed'
        ? coupon.value
        : 0;
  return { ok: true, code: coupon.code, type: coupon.type, discount, label: coupon.label };
}

export function computeOrderTotals(
  lineTotals: number[],
  deliveryMethod: string,
  couponRecord: CouponRecord | null | undefined
) {
  const subtotal = lineTotals.reduce((acc, n) => acc + n, 0);
  const deliveryMeta = DELIVERY.find((d) => d.id === deliveryMethod) ?? DELIVERY[0];
  let shipping = lineTotals.length > 0 ? deliveryMeta.price : 0;
  if (deliveryMeta.freeOver && subtotal >= deliveryMeta.freeOver) {
    shipping = 0;
  }

  let discount = 0;
  let appliedCoupon: { code: string; type: string; discount: number; label: LocalizedText } | null = null;
  if (couponRecord) {
    const validated = validateCouponRecord(couponRecord, subtotal);
    if (validated.ok) {
      appliedCoupon = validated;
      discount = validated.type === 'shipping' ? shipping : validated.discount;
    }
  }

  return {
    subtotal,
    shipping,
    discount,
    total: Math.max(0, subtotal + shipping - discount),
    coupon: appliedCoupon,
  };
}

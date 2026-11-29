import { describe, expect, it } from 'vitest';
import { computeOrderTotals, priceForSize, validateCouponRecord } from '../server/lib/pricing.js';
import { COURIERS, evaluateOrderProgress, initTrackingState, type SyncableOrder } from '../server/lib/tracking.js';

describe('Pricing calculations', () => {
  it('computes default and custom size prices accurately', () => {
    expect(priceForSize({ price: 300000, sizePrices: null }, 's')).toBe(250000);
    expect(priceForSize({ price: 300000, sizePrices: null }, 'm')).toBe(300000);
    expect(priceForSize({ price: 300000, sizePrices: null }, 'l')).toBe(450000);
    expect(priceForSize({ price: 300000, sizePrices: { s: 275000, l: 499000 } }, 's')).toBe(275000);
    expect(priceForSize({ price: 300000, sizePrices: { s: 275000, l: 499000 } }, 'l')).toBe(499000);
  });

  it('validates coupons and applies free shipping threshold properly', () => {
    const fixed = { code: 'FIRSTBLOOM', type: 'fixed', value: 50000, min: 300000, active: true, label: { id: '50k', en: '50k' } };
    expect(validateCouponRecord(fixed, 250000)).toEqual({ ok: false, error: 'min', min: 300000 });
    expect(validateCouponRecord({ ...fixed, active: false }, 400000)).toEqual({ ok: false, error: 'invalid' });

    const regularBelow = computeOrderTotals([350000], 'regular', fixed);
    expect(regularBelow.shipping).toBe(25000);
    expect(regularBelow.discount).toBe(50000);
    expect(regularBelow.total).toBe(325000);

    const regularFree = computeOrderTotals([500000], 'regular', null);
    expect(regularFree.shipping).toBe(0);
    expect(regularFree.total).toBe(500000);

    const freeship = { code: 'FREESHIP', type: 'shipping', value: 0, min: 0, active: true, label: { id: 'Free', en: 'Free' } };
    const expressFree = computeOrderTotals([300000], 'express', freeship);
    expect(expressFree.shipping).toBe(45000);
    expect(expressFree.discount).toBe(45000);
    expect(expressFree.total).toBe(300000);
  });
});

describe('Tracking schedule & expiration sync', () => {
  it('expires overdue awaiting_payment orders cleanly', () => {
    const now = 1_700_000_000_000;
    const order: SyncableOrder = {
      id: 'BLM1',
      status: 'awaiting_payment',
      manualHold: false,
      payment: { method: 'bank', channel: '', status: 'pending', expiresAt: now - 1000, paidAt: null, ref: '8808' },
      tracking: {
        resi: 'BLM-REG-1',
        courier: COURIERS[0],
        displayEtaAt: now + 60000,
        deliveredAt: null,
        currentNote: { id: 'Menunggu', en: 'Waiting' },
        currentLocation: { id: 'Bloom', en: 'Bloom' },
        lastUpdateAt: now - 5000,
      },
      trackingLogs: [],
      trackingSchedule: [],
      timeline: [{ status: 'awaiting_payment', at: now - 100000 }],
    };

    const res = evaluateOrderProgress(order, now);
    expect(res).toEqual({ changed: true, expiredNow: true });
    expect(order.status).toBe('cancelled');
    expect(order.payment.status).toBe('expired');
  });

  it('advances COD tracking checkpoints and marks COD paid upon delivery', () => {
    const baseTs = 1_700_000_000_000;
    const init = initTrackingState({
      orderId: 'BLM2',
      delivery: { method: 'pickup', date: '2026-12-01', slot: '09-12' },
      recipient: { name: 'Ayu', phone: '0812', address: 'Kemang', city: 'Jakarta', postal: '12730' },
      status: 'processing',
      baseTs,
      startProcessing: true,
    });

    const order: SyncableOrder = {
      id: 'BLM2',
      status: 'processing',
      manualHold: false,
      payment: { method: 'cod', channel: '', status: 'cod', expiresAt: null, paidAt: null, ref: 'BLM-COD' },
      tracking: init.tracking,
      trackingLogs: init.trackingLogs,
      trackingSchedule: init.trackingSchedule,
      timeline: [{ status: 'processing', at: baseTs }],
    };

    const res = evaluateOrderProgress(order, baseTs + 70000);
    expect(res.changed).toBe(true);
    expect(res.expiredNow).toBe(false);
    expect(order.status).toBe('delivered');
    expect(order.payment.status).toBe('paid');
    expect(order.tracking.deliveredAt).toBe(baseTs + 68000);
  });
});

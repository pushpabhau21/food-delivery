import { describe, it, expect } from 'vitest';
import { calculateTotals, isPincodeDeliverable, minOrderFor } from '../pricing.js';

// Reference settings matching section 5.1 defaults.
const baseSettings = {
  gstPercent: 5,
  gstLabel: 'GST & Charges',
  packaging: { mode: 'perOrder', amount: 15 },
  delivery: { baseFee: 0, freeAbove: null, minOrder: 0, pincodes: [] },
};

describe('calculateTotals — reference cases from the screenshots', () => {
  it('6 × ABC Juice ₹150 → TO PAY ₹960', () => {
    const r = calculateTotals({
      items: [{ price: 150, qty: 6 }],
      settings: baseSettings,
      coupon: null,
      pincode: null,
    });
    expect(r.itemTotal).toBe(900);
    expect(r.gst).toBe(45);
    expect(r.packaging).toBe(15);
    expect(r.delivery).toBe(0);
    expect(r.total).toBe(960);
  });

  it('3 × ABC Juice ₹150 → TO PAY ₹488', () => {
    const r = calculateTotals({
      items: [{ price: 150, qty: 3 }],
      settings: baseSettings,
      coupon: null,
      pincode: null,
    });
    expect(r.itemTotal).toBe(450);
    expect(r.gst).toBe(23); // Math.round(22.5) === 23
    expect(r.packaging).toBe(15);
    expect(r.total).toBe(488);
  });
});

describe('calculateTotals — coupons', () => {
  it('percent coupon discounts before GST', () => {
    const r = calculateTotals({
      items: [{ price: 100, qty: 4 }],
      settings: baseSettings,
      coupon: { type: 'percent', value: 10, maxDiscount: null },
    });
    expect(r.itemTotal).toBe(400);
    expect(r.discount).toBe(40); // floor(400 × 10 / 100)
    expect(r.taxable).toBe(360);
    expect(r.gst).toBe(18);
    expect(r.total).toBe(360 + 18 + 15);
  });

  it('percent coupon respects maxDiscount', () => {
    const r = calculateTotals({
      items: [{ price: 1000, qty: 1 }],
      settings: baseSettings,
      coupon: { type: 'percent', value: 50, maxDiscount: 100 },
    });
    expect(r.discount).toBe(100);
  });

  it('flat coupon larger than the cart is capped at item total', () => {
    const r = calculateTotals({
      items: [{ price: 100, qty: 1 }],
      settings: baseSettings,
      coupon: { type: 'flat', value: 500 },
    });
    expect(r.discount).toBe(100);
    expect(r.taxable).toBe(0);
    expect(r.gst).toBe(0);
    expect(r.total).toBe(15); // packaging only
  });

  it('freeDelivery coupon zeroes the delivery fee', () => {
    const s = {
      ...baseSettings,
      delivery: { baseFee: 40, freeAbove: 500, minOrder: 0, pincodes: [] },
    };
    const r = calculateTotals({
      items: [{ price: 100, qty: 1 }],
      settings: s,
      coupon: { type: 'freeDelivery', value: 0 },
    });
    expect(r.delivery).toBe(0);
    expect(r.total).toBe(100 + 5 + 15 + 0);
  });
});

describe('calculateTotals — delivery rules', () => {
  const s = {
    ...baseSettings,
    delivery: { baseFee: 30, freeAbove: 500, minOrder: 0, pincodes: [] },
  };

  it('free-delivery threshold: exactly equal counts as free', () => {
    const r = calculateTotals({ items: [{ price: 100, qty: 5 }], settings: s });
    expect(r.itemTotal).toBe(500);
    expect(r.delivery).toBe(0);
  });

  it('below the threshold pays the base fee', () => {
    const r = calculateTotals({ items: [{ price: 100, qty: 4 }], settings: s });
    expect(r.itemTotal).toBe(400);
    expect(r.delivery).toBe(30);
  });

  it('per-pincode fee overrides the base fee', () => {
    const s2 = {
      ...baseSettings,
      delivery: {
        baseFee: 30,
        freeAbove: null,
        minOrder: 0,
        pincodes: [{ pincode: '423105', fee: 20, minOrder: null, enabled: true }],
      },
    };
    expect(calculateTotals({ items: [{ price: 100, qty: 1 }], settings: s2, pincode: '423105' }).delivery).toBe(20);
    expect(calculateTotals({ items: [{ price: 100, qty: 1 }], settings: s2, pincode: '400001' }).delivery).toBe(30);
  });

  it('perItem packaging multiplies by quantity', () => {
    const s2 = { ...baseSettings, packaging: { mode: 'perItem', amount: 5 } };
    const r = calculateTotals({ items: [{ price: 100, qty: 3 }], settings: s2 });
    expect(r.packaging).toBe(15);
    expect(r.total).toBe(300 + 15 + 15 + 0);
  });
});

describe('calculateTotals — edge cases', () => {
  it('empty cart is all zeros', () => {
    const r = calculateTotals({ items: [], settings: baseSettings });
    expect(r).toMatchObject({ itemTotal: 0, discount: 0, gst: 0, packaging: 0, delivery: 0, total: 0, totalQty: 0 });
  });

  it('malformed rows are ignored', () => {
    const r = calculateTotals({
      items: [{ price: -5, qty: 2 }, { price: 100, qty: 0 }, null, { price: 50, qty: 2 }],
      settings: baseSettings,
    });
    expect(r.itemTotal).toBe(100);
  });
});

describe('pincode helpers', () => {
  const s = {
    delivery: {
      baseFee: 0,
      freeAbove: null,
      minOrder: 150,
      pincodes: [
        { pincode: '423105', fee: 25, minOrder: 100, enabled: true },
        { pincode: '400001', fee: null, minOrder: null, enabled: false },
      ],
    },
  };

  it('empty list delivers anywhere', () => {
    expect(isPincodeDeliverable({ delivery: { pincodes: [] } }, '110001')).toBe(true);
  });

  it('only enabled listed pincodes are deliverable', () => {
    expect(isPincodeDeliverable(s, '423105')).toBe(true);
    expect(isPincodeDeliverable(s, '400001')).toBe(false);
    expect(isPincodeDeliverable(s, '411001')).toBe(false);
    expect(isPincodeDeliverable(s, '')).toBe(false);
  });

  it('minOrderFor prefers the pincode entry', () => {
    expect(minOrderFor(s, '423105')).toBe(100);
    expect(minOrderFor(s, '411001')).toBe(150);
  });
});

import { describe, it, expect } from 'vitest';
import { validateCoupon, normalizeCouponCode, isValidCouponCodeFormat, couponChipLabel } from '../coupons.js';

const now = new Date('2026-06-15T12:00:00+05:30');

describe('validateCoupon', () => {
  const base = { itemTotal: 500, now };

  it('rejects a missing coupon', () => {
    const r = validateCoupon({ coupon: null, ...base });
    expect(r.valid).toBe(false);
    expect(r.reason).toBe('Invalid coupon code.');
  });

  it('rejects an inactive coupon', () => {
    const r = validateCoupon({ coupon: { active: false, type: 'percent', value: 10 }, ...base });
    expect(r.valid).toBe(false);
  });

  it('rejects below the minimum order with a clear reason', () => {
    const r = validateCoupon({
      coupon: { active: true, type: 'percent', value: 10, minOrder: 300 },
      itemTotal: 250,
      now,
    });
    expect(r.valid).toBe(false);
    expect(r.reason).toBe('Minimum order for this coupon is ₹300.');
  });

  it('accepts exactly at the minimum', () => {
    const r = validateCoupon({
      coupon: { active: true, type: 'percent', value: 10, minOrder: 300 },
      itemTotal: 300,
      now,
    });
    expect(r.valid).toBe(true);
  });

  it('rejects an expired coupon', () => {
    const r = validateCoupon({
      coupon: { active: true, type: 'flat', value: 50, minOrder: 0, endsAt: new Date('2026-06-01T00:00:00+05:30') },
      ...base,
    });
    expect(r.valid).toBe(false);
    expect(r.reason).toBe('This coupon has expired.');
  });

  it('rejects a coupon that has not started yet', () => {
    const r = validateCoupon({
      coupon: { active: true, type: 'flat', value: 50, minOrder: 0, startsAt: new Date('2026-07-01T00:00:00+05:30') },
      ...base,
    });
    expect(r.valid).toBe(false);
  });

  it('enforces firstOrderOnly', () => {
    const coupon = { active: true, type: 'flat', value: 50, minOrder: 0, firstOrderOnly: true };
    expect(validateCoupon({ coupon, ...base, isFirstOrder: true }).valid).toBe(true);
    const r = validateCoupon({ coupon, ...base, isFirstOrder: false });
    expect(r.valid).toBe(false);
    expect(r.reason).toBe('This coupon is only for your first order.');
  });

  it('enforces maxUsesPerCustomer', () => {
    const coupon = { active: true, type: 'percent', value: 10, minOrder: 0, maxUsesPerCustomer: 1 };
    expect(validateCoupon({ coupon, ...base, ownUses: 0 }).valid).toBe(true);
    expect(validateCoupon({ coupon, ...base, ownUses: 1 }).valid).toBe(false);
  });

  it('enforces maxTotalUses when the count is supplied', () => {
    const coupon = { active: true, type: 'percent', value: 10, minOrder: 0, maxTotalUses: 5 };
    expect(validateCoupon({ coupon, ...base, totalUses: 5 }).valid).toBe(false);
    expect(validateCoupon({ coupon, ...base, totalUses: 4 }).valid).toBe(true);
  });
});

describe('coupon code helpers', () => {
  it('normalises case and whitespace', () => {
    expect(normalizeCouponCode('  dhk10 ')).toBe('DHK10');
  });

  it('validates the allowed pattern', () => {
    expect(isValidCouponCodeFormat('DHK10')).toBe(true);
    expect(isValidCouponCodeFormat('FIRST50')).toBe(true);
    expect(isValidCouponCodeFormat('FREE-DEL_2')).toBe(true);
    expect(isValidCouponCodeFormat('AB')).toBe(false);
    expect(isValidCouponCodeFormat('BAD CODE')).toBe(false);
  });

  it('builds chip labels from the rules', () => {
    expect(couponChipLabel({ id: 'DHK10', type: 'percent', value: 10, minOrder: 300 })).toBe('DHK10 · 10% above ₹300');
    expect(couponChipLabel({ id: 'FIRST50', type: 'flat', value: 50, minOrder: 0 })).toBe('FIRST50 · ₹50');
    expect(couponChipLabel({ id: 'FREEDEL', type: 'freeDelivery', minOrder: 399 })).toBe('FREEDEL · Free delivery above ₹399');
  });
});

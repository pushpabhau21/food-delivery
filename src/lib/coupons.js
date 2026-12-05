// Coupon validation — pure and unit-tested.
// On the Spark plan these rules run in the browser; the admin visually
// re-checks every order (see README "Security notes" and section 14).

import { COUPON_CODE_REGEX } from '../config/constants.js';

/**
 * Validate a coupon against the current cart and customer history.
 *
 * @param {Object} input
 * @param {Object|null} input.coupon     coupon document (coupons/{CODE}) or null
 * @param {number} input.itemTotal        cart item total (before charges)
 * @param {Date}   [input.now]            current time (injectable for tests)
 * @param {number} [input.ownUses]        how many non-cancelled orders this customer already used it on
 * @param {boolean}[input.isFirstOrder]   customer has no previous non-cancelled order
 * @param {number|null} [input.totalUses] optional global usage count (admin-side only on Spark)
 * @returns {{valid:boolean, reason:string|null, coupon:Object|null}}
 */
export function validateCoupon({ coupon, itemTotal, now = new Date(), ownUses = 0, isFirstOrder = true, totalUses = null }) {
  if (!coupon || coupon.active === false) {
    return { valid: false, reason: 'Invalid coupon code.', coupon: null };
  }

  const start = toDate(coupon.startsAt);
  const end = toDate(coupon.endsAt);
  if (start && now < start) return { valid: false, reason: 'This coupon is not active yet.', coupon };
  if (end && now > end) return { valid: false, reason: 'This coupon has expired.', coupon };

  const minOrder = Number(coupon.minOrder || 0);
  if (itemTotal < minOrder) {
    return { valid: false, reason: `Minimum order for this coupon is ₹${minOrder}.`, coupon };
  }

  if (coupon.maxTotalUses != null && totalUses != null && totalUses >= Number(coupon.maxTotalUses)) {
    return { valid: false, reason: 'This coupon has reached its usage limit.', coupon };
  }

  if (coupon.maxUsesPerCustomer != null && ownUses >= Number(coupon.maxUsesPerCustomer)) {
    return { valid: false, reason: 'You have already used this coupon.', coupon };
  }

  if (coupon.firstOrderOnly && !isFirstOrder) {
    return { valid: false, reason: 'This coupon is only for your first order.', coupon };
  }

  return { valid: true, reason: null, coupon };
}

// Normalise a typed code: trim + upper-case. Codes are matched exactly
// (case-insensitive) so hidden coupons cannot be discovered by guessing.
export function normalizeCouponCode(raw) {
  return String(raw || '').trim().toUpperCase();
}

export function isValidCouponCodeFormat(code) {
  return COUPON_CODE_REGEX.test(code);
}

// Short human label used on the cart coupon chips, e.g. "DHK10 · 10% above ₹300".
export function couponChipLabel(coupon) {
  const code = String(coupon.id || coupon.code || '').toUpperCase();
  let rule = '';
  if (coupon.type === 'percent') {
    rule = `${coupon.value}%`;
    if (coupon.minOrder) rule += ` above ₹${Number(coupon.minOrder)}`;
  } else if (coupon.type === 'flat') {
    rule = `₹${Number(coupon.value)}`;
    if (coupon.minOrder) rule += ` above ₹${Number(coupon.minOrder)}`;
  } else if (coupon.type === 'freeDelivery') {
    rule = `Free delivery`;
    if (coupon.minOrder) rule += ` above ₹${Number(coupon.minOrder)}`;
  }
  return `${code} · ${rule}`;
}

function toDate(v) {
  if (!v) return null;
  if (typeof v?.toDate === 'function') return v.toDate();
  if (v instanceof Date) return v;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

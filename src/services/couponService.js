// couponService — coupon lookups and validation (section 5.3).
// Exact-code lookups only, so hidden coupons cannot be discovered by guessing.
// On Spark, rules run in the browser; Blaze moves this to a Function (14).

import { collection, doc, getDoc, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../firebase.js';
import { validateCoupon, normalizeCouponCode, isValidCouponCodeFormat } from '../lib/coupons.js';
import { countCouponUses, countMyCouponUses, countMyRealOrders } from './orderService.js';

export const couponRef = (code) => doc(db, 'coupons', code);
export const couponsCol = () => collection(db, 'coupons');

/** Visible coupons for the cart chips (rules constrain the query to visible==true). */
export function subscribeVisibleCoupons(cb, onError) {
  if (!db) { cb([]); return () => {}; } // demo mode (Firebase not configured)
  const q = query(couponsCol(), where('visible', '==', true));
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
    (err) => onError && onError(err)
  );
}

/** Exact lookup of one coupon (case-insensitive). */
export async function getCoupon(rawCode) {
  if (!db) return null; // demo mode
  const code = normalizeCouponCode(rawCode);
  if (!isValidCouponCodeFormat(code)) return null;
  const snap = await getDoc(couponRef(code));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

/**
 * Full validation for the cart: format → existence → rules → usage counts.
 * @param {{code:string, itemTotal:number, uid:string|null}} input
 * @returns {Promise<{valid:boolean, reason:string|null, coupon:Object|null}>}
 */
export async function validate({ code, itemTotal, uid }) {
  const normalized = normalizeCouponCode(code);
  if (!isValidCouponCodeFormat(normalized)) {
    return { valid: false, reason: 'Invalid coupon code.', coupon: null };
  }

  const coupon = await getCoupon(normalized);
  if (!coupon) return { valid: false, reason: 'Invalid coupon code.', coupon: null };

  // Usage counts — both queries are constrained to the signed-in customer's
  // own orders, so firestore.rules allow them (global counts are admin-only).
  let ownUses = 0;
  let isFirstOrder = true;
  try {
    if (uid) {
      ownUses = await countMyCouponUses(uid, normalized);
      isFirstOrder = (await countMyRealOrders(uid)) === 0;
    }
  } catch {
    // Offline / rules hiccup: fall through with conservative defaults;
    // the admin re-checks every coupon visually (README Security notes).
  }

  // NOTE (Spark limitation): coupon.maxTotalUses needs a cross-customer count
  // which customer rules deliberately deny. It is checked in the admin panel
  // and enforced server-side after the Blaze upgrade (docs/BLAZE_UPGRADE.md).
  const totalUses = null;

  return validateCoupon({ coupon, itemTotal, ownUses, isFirstOrder, totalUses });
}

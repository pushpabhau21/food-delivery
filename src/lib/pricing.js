// Pricing engine — the single source of truth for money.
// Used by: cart, pay page, order pages, admin integrity check, print bill.
// Pure functions only: no React, no Firebase. Fully unit-tested (npm test).

/**
 * Calculate all order charges from first principles.
 *
 * @param {Object}  input
 * @param {Array}   input.items    [{ price, qty }] — integer rupees, price snapshot
 * @param {Object}  input.settings settings document (or a subset with gst/packaging/delivery)
 * @param {Object|null} input.coupon  validated coupon (from lib/coupons) or null
 * @param {string|null} input.pincode delivery pincode (string) or null
 * @returns {{itemTotal:number, discount:number, taxable:number, gstPercent:number,
 *           gst:number, packaging:number, delivery:number, total:number, totalQty:number}}
 */
export function calculateTotals({ items, settings, coupon = null, pincode = null }) {
  const safeItems = Array.isArray(items) ? items : [];
  const gstPercent = num(settings?.gstPercent, 0);
  const packMode = settings?.packaging?.mode === 'perItem' ? 'perItem' : 'perOrder';
  const packAmount = Math.max(0, Math.round(num(settings?.packaging?.amount, 0)));
  const baseFee = Math.max(0, Math.round(num(settings?.delivery?.baseFee, 0)));
  const freeAbove =
    settings?.delivery?.freeAbove === null || settings?.delivery?.freeAbove === undefined
      ? null
      : Math.round(num(settings.delivery.freeAbove, 0));

  // Item total and quantity (integers only; ignore malformed rows).
  let itemTotal = 0;
  let totalQty = 0;
  for (const it of safeItems) {
    const price = Math.round(num(it?.price, 0));
    const qty = Math.round(num(it?.qty, 0));
    if (price > 0 && qty > 0) {
      itemTotal += price * qty;
      totalQty += qty;
    }
  }

  // Coupon discount (coupon must already be validated by lib/coupons.js).
  let discount = 0;
  let deliveryFreeByCoupon = false;
  if (coupon && coupon.valid !== false) {
    if (coupon.type === 'percent') {
      discount = Math.floor((itemTotal * num(coupon.value, 0)) / 100);
      if (coupon.maxDiscount != null) discount = Math.min(discount, Math.round(num(coupon.maxDiscount, 0)));
    } else if (coupon.type === 'flat') {
      discount = Math.min(Math.round(num(coupon.value, 0)), itemTotal);
    } else if (coupon.type === 'freeDelivery') {
      deliveryFreeByCoupon = true;
    }
    discount = Math.max(0, discount);
  }

  const taxable = Math.max(0, itemTotal - discount);
  // Math.round(22.5) === 23 in JS — matches the ₹450 → ₹488 reference case.
  const gst = Math.max(0, Math.round((taxable * gstPercent) / 100));

  const packaging = totalQty === 0 ? 0 : packMode === 'perItem' ? packAmount * totalQty : packAmount;

  const delivery = resolveDelivery({
    settings,
    itemTotal,
    pincode,
    freeByCoupon: deliveryFreeByCoupon,
    baseFee,
    freeAbove,
  });

  const total = taxable + gst + packaging + delivery;
  return { itemTotal, discount, taxable, gstPercent, gst, packaging, delivery, total, totalQty };
}

// Delivery fee: coupon free-delivery → 0; free-delivery threshold met → 0;
// pincode-specific fee if configured → that fee; otherwise base fee.
function resolveDelivery({ settings, itemTotal, pincode, freeByCoupon, baseFee, freeAbove }) {
  if (freeByCoupon) return 0;
  if (freeAbove != null && itemTotal >= freeAbove) return 0;

  const list = settings?.delivery?.pincodes;
  if (Array.isArray(list) && list.length > 0 && pincode) {
    const entry = list.find((p) => String(p?.pincode) === String(pincode) && p?.enabled !== false);
    // A configured list means only enabled pincodes are deliverable; the cart
    // blocks non-listed pincodes before we get here, so fall through to baseFee
    // only when the pincode is listed.
    if (entry) return entry.fee == null ? baseFee : Math.max(0, Math.round(num(entry.fee, 0)));
  }
  return baseFee;
}

// Is this pincode deliverable at all? (Empty list = deliver anywhere.)
export function isPincodeDeliverable(settings, pincode) {
  const list = settings?.delivery?.pincodes;
  if (!Array.isArray(list) || list.length === 0) return true;
  if (!pincode) return false;
  return list.some((p) => String(p?.pincode) === String(pincode) && p?.enabled !== false);
}

// Minimum order for a pincode (0 when unset).
export function minOrderFor(settings, pincode) {
  const list = settings?.delivery?.pincodes;
  if (Array.isArray(list) && list.length > 0 && pincode) {
    const entry = list.find((p) => String(p?.pincode) === String(pincode) && p?.enabled !== false);
    if (entry && entry.minOrder != null) return Math.round(num(entry.minOrder, 0));
  }
  return Math.max(0, Math.round(num(settings?.delivery?.minOrder, 0)));
}

function num(v, fallback) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

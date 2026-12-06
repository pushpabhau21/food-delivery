// WhatsApp helpers (section 6.4). Everything placed into the URL is encoded.

// Accepts numbers with or without +91 / spaces / dashes → "91XXXXXXXXXX".
export function normalizeWhatsAppNumber(raw) {
  let digits = String(raw || '').replace(/\D/g, '');
  if (digits.length > 10 && digits.startsWith('91')) digits = digits.slice(-10);
  if (digits.length === 10) return `91${digits}`;
  return digits; // already in full international form (or empty)
}

export function isValidWhatsAppNumber(raw) {
  return /^91[6-9][0-9]{9}$/.test(normalizeWhatsAppNumber(raw));
}

/** https://wa.me/91XXXXXXXXXX?text=<encoded> — never put unencoded text in the URL. */
export function buildWhatsAppLink(rawNumber, message) {
  const num = normalizeWhatsAppNumber(rawNumber);
  const text = encodeURIComponent(String(message || ''));
  if (!num) return `https://wa.me/?text=${text}`;
  return `https://wa.me/${num}?text=${text}`;
}

/** Pre-filled new-order message for the Order Done page. */
export function buildOrderMessage(order) {
  const c = order?.customer || {};
  const lines = [`New order ${order?.orderId || ''}`];
  lines.push(`Name: ${c.name || ''}  Phone: ${c.phone || ''}`);
  lines.push('Items:');
  for (const it of order?.items || []) {
    lines.push(`- ${it.name} × ${it.qty} = ₹${Math.round(it.price * it.qty)}`);
  }
  const statusText = statusPhrase(order);
  lines.push(`Total: ₹${Math.round(order?.pricing?.total || 0)} (${paymentLabel(order)}, ${statusText})`);
  if (c.address) {
    const parts = [c.address, c.landmark, c.location, c.pincode].filter(Boolean);
    lines.push(`Address: ${parts.join(', ')}`);
  }
  if (order?.couponCode) lines.push(`Coupon: ${order.couponCode}`);
  return lines.join('\n');
}

/** Status-update message used by the admin "Notify customer" button. */
export function buildStatusMessage({ name, orderId, status, eta }) {
  const phrases = {
    confirmed: `your order ${orderId} is confirmed.`,
    preparing: `your order ${orderId} is being prepared.`,
    out_for_delivery: `your order ${orderId} is out for delivery.`,
    delivered: `your order ${orderId} has been delivered. Enjoy your meal!`,
    rejected: `we could not verify the payment for order ${orderId}. Please contact us.`,
    cancelled: `order ${orderId} has been cancelled.`,
  };
  const body = phrases[status] || `your order ${orderId} status: ${status}.`;
  let msg = `Hi ${name || 'there'}, ${body}`;
  if (status === 'confirmed' && eta) msg += ` ETA ${eta}.`;
  msg += ' – Daily Healthy Kitchen';
  return msg;
}

function paymentLabel(order) {
  return order?.payment?.method === 'cod' ? 'Cash on Delivery' : 'UPI';
}

function statusPhrase(order) {
  const map = {
    awaiting_payment: 'awaiting payment',
    payment_submitted: 'payment submitted',
    placed: 'order placed',
    confirmed: 'confirmed',
    preparing: 'preparing',
    out_for_delivery: 'on the way',
    delivered: 'delivered',
    rejected: 'payment not received',
    cancelled: 'cancelled',
  };
  return map[order?.status] || order?.status || '';
}

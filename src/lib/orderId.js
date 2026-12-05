// Order ID generator: DHK- + 6 characters from a confusion-free charset.
// Uses crypto.getRandomValues (available in browsers and Node 18+).

import { ORDER_ID_CHARSET, ORDER_ID_REGEX } from '../config/constants.js';

/** @returns {string} e.g. "DHK-A7K2M9" */
export function generateOrderId() {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += ORDER_ID_CHARSET[bytes[i] % ORDER_ID_CHARSET.length];
  }
  return `DHK-${out}`;
}

export function isValidOrderId(id) {
  return ORDER_ID_REGEX.test(String(id || ''));
}

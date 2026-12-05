// UPI deep-link builder (section 6.3).
// upi://pay?pa=<vpa>&pn=<payee>&am=<amount>&cu=INR&tn=<orderId>&tr=<orderId>
// Every parameter is URL-encoded. Refuses placeholder VPAs.

import { VPA_REGEX } from '../config/constants.js';

export class UpiNotConfiguredError extends Error {
  constructor() {
    super('Payment is not configured yet. Please contact the restaurant.');
    this.name = 'UpiNotConfiguredError';
  }
}

/**
 * Build the UPI intent link.
 * @param {{vpa:string, payeeName:string, amount:number, orderId:string}} input
 * @returns {string} upi:// URL
 * @throws {UpiNotConfiguredError} when the VPA is missing or still a placeholder.
 */
export function buildUpiLink({ vpa, payeeName, amount, orderId }) {
  const cleanVpa = String(vpa || '').trim();
  if (!cleanVpa || cleanVpa === 'YOUR_UPI_ID@bank' || !VPA_REGEX.test(cleanVpa)) {
    throw new UpiNotConfiguredError();
  }
  const amt = (Math.round(Number(amount) || 0)).toFixed(2); // e.g. "960.00"
  const params = new URLSearchParams();
  params.set('pa', cleanVpa);
  params.set('pn', String(payeeName || '').trim() || 'Daily Healthy Kitchen');
  params.set('am', amt);
  params.set('cu', 'INR');
  params.set('tn', String(orderId || ''));
  params.set('tr', String(orderId || ''));
  return `upi://pay?${params.toString()}`;
}

// True when a real (non-placeholder) VPA is configured.
export function isUpiConfigured(vpa) {
  const v = String(vpa || '').trim();
  return Boolean(v) && v !== 'YOUR_UPI_ID@bank' && VPA_REGEX.test(v);
}

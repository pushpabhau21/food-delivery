// Input validators — shared by every form. Each returns true/false or an
// English error message so the UI can show friendly inline errors (9.3).

import {
  NAME_REGEX,
  PHONE_REGEX,
  PINCODE_REGEX,
  VPA_REGEX,
  COUPON_CODE_REGEX,
  UTR_REGEX,
  MAX_ADDRESS_LEN,
  MAX_LANDMARK_LEN,
  MAX_NAME_LEN,
} from '../config/constants.js';

export function validateName(raw) {
  const v = String(raw || '').trim().replace(/\s+/g, ' ');
  if (v.length < 2) return 'Please enter at least 2 characters.';
  if (v.length > MAX_NAME_LEN) return `Name must be ${MAX_NAME_LEN} characters or fewer.`;
  if (!NAME_REGEX.test(v)) return 'Use letters, spaces, dots, hyphens or apostrophes only.';
  return null;
}

export function validatePhone(raw) {
  const v = String(raw || '').replace(/[\s\-()]/g, '').replace(/^\+91/, '');
  if (!PHONE_REGEX.test(v)) return 'Enter a valid 10-digit Indian mobile number.';
  return null;
}

// Normalise a phone to its 10 digits (used before saving).
export function normalizePhone(raw) {
  return String(raw || '').replace(/[\s\-()]/g, '').replace(/^\+91/, '').slice(0, 12);
}

export function validatePincode(raw) {
  const v = String(raw || '').trim();
  if (!PINCODE_REGEX.test(v)) return 'Enter a valid 6-digit pincode.';
  return null;
}

export function validateAddress(raw) {
  const v = String(raw || '').trim();
  if (v.length < 10) return 'Please enter a complete delivery address.';
  if (v.length > MAX_ADDRESS_LEN) return `Address must be ${MAX_ADDRESS_LEN} characters or fewer.`;
  return null;
}

export function validateLandmark(raw) {
  const v = String(raw || '').trim();
  if (v.length > MAX_LANDMARK_LEN) return `Landmark must be ${MAX_LANDMARK_LEN} characters or fewer.`;
  return null;
}

export function validateVpa(raw) {
  const v = String(raw || '').trim();
  if (v === 'YOUR_UPI_ID@bank') return null; // placeholder is allowed until the owner replaces it
  if (!VPA_REGEX.test(v)) return 'Enter a valid UPI ID (e.g. name@bank).';
  return null;
}

export function validateCouponCode(raw) {
  const v = String(raw || '').trim().toUpperCase();
  if (!COUPON_CODE_REGEX.test(v)) return 'Invalid coupon code.';
  return null;
}

export function validateUtr(raw) {
  const v = String(raw || '').trim();
  if (v === '') return null; // optional
  if (!UTR_REGEX.test(v)) return 'UTR must be 8–30 letters or digits.';
  return null;
}

// Admin-entered image URLs must be https:// (no uploads on the Spark plan).
export function validateHttpsUrl(raw) {
  const v = String(raw || '').trim();
  if (v === '') return null; // empty = use default placeholder
  let url;
  try {
    url = new URL(v);
  } catch {
    return 'Enter a valid URL starting with https://';
  }
  if (url.protocol !== 'https:') return 'Enter a valid URL starting with https://';
  return null;
}

export function validateHttpsUrlRequired(raw) {
  return validateHttpsUrl(raw) || 'Enter a URL starting with https://';
}

// Integer within [min, max] (prices, fees, percentages…).
export function validateIntRange(raw, min, max, label = 'Value') {
  const s = String(raw ?? '').trim();
  if (!/^-?\d+$/.test(s)) return `${label} must be a whole number.`;
  const n = Number(s);
  if (n < min || n > max) return `${label} must be between ${min} and ${max}.`;
  return null;
}

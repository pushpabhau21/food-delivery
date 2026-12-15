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

// Optional alternate mobile number (a family member at home, for example).
// Empty is valid; when filled it must pass the same rule as validatePhone and
// differ from the main phone number.
export function validateAltPhone(raw, mainPhone) {
  const v = String(raw || '').replace(/[\s\-()]/g, '').replace(/^\+91/, '');
  if (v === '') return null; // optional
  if (!PHONE_REGEX.test(v)) return 'Enter a valid 10-digit Indian mobile number.';
  const main = String(mainPhone || '').replace(/[\s\-()]/g, '').replace(/^\+91/, '');
  if (v === main) return 'Alternate number must be different from your phone number.';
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

// Stricter UTR used when the customer confirms payment on the Pay page:
// optional, but when entered it must be exactly 12 digits (mirrors the
// firestore.rules customer-confirm branch).
export function validatePaymentUtr(raw) {
  const v = String(raw || '').trim();
  if (v === '') return null; // optional
  if (!/^[0-9]{12}$/.test(v)) return 'Enter the 12-digit UTR / reference number.';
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

// Admin-entered image sources may be EITHER an https:// link (hosted photo)
// OR a site-relative path to a bundled photo in public/images/
// (e.g. /images/menu/cheese-pizza.webp). Empty means "use the placeholder".
export function validateImageSource(raw) {
  const v = String(raw || '').trim();
  if (v === '') return null; // empty = default placeholder
  if (v.startsWith('/images/')) {
    if (!/\.(png|jpe?g|webp|avif|gif|svg)$/i.test(v)) {
      return 'Image path must end in .jpg, .jpeg, .png, .webp, .avif or .svg';
    }
    return null;
  }
  return validateHttpsUrl(v) || 'Enter an https:// link or a path starting with /images/';
}

// Integer within [min, max] (prices, fees, percentages…).
export function validateIntRange(raw, min, max, label = 'Value') {
  const s = String(raw ?? '').trim();
  if (!/^-?\d+$/.test(s)) return `${label} must be a whole number.`;
  const n = Number(s);
  if (n < min || n > max) return `${label} must be between ${min} and ${max}.`;
  return null;
}

// ---- Account-mode validators (Part C) -------------------------------------

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateEmail(raw) {
  const v = String(raw || '').trim();
  if (!v) return 'Please enter your email address.';
  if (v.length > 254 || !EMAIL_REGEX.test(v)) return 'Enter a valid email address.';
  return null;
}

export function validatePassword(raw) {
  const v = String(raw || '');
  if (v.length < 8) return 'Choose a password with at least 8 characters.';
  return null;
}

// Team page (Part A2): UID pasted from Firebase Authentication.
export const TEAM_UID_REGEX = /^[A-Za-z0-9]{20,128}$/;

export function validateTeamUid(raw) {
  const v = String(raw || '').trim();
  if (!v) return 'Please paste the UID from Firebase Authentication.';
  if (!TEAM_UID_REGEX.test(v)) return 'That does not look like a Firebase UID (20–128 letters or digits).';
  return null;
}

export function validateTeamRole(raw) {
  return raw === 'owner' || raw === 'staff' ? null : 'Choose a valid role: owner or staff.';
}

export function validateTeamEmail(raw) {
  const v = String(raw || '').trim();
  if (!v) return null; // optional on the Team page
  return validateEmail(v);
}

export function validateTeamName(raw) {
  const v = String(raw || '').trim();
  if (v.length > 60) return 'Name must be 60 characters or fewer.';
  return null;
}

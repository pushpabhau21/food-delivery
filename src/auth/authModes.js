// Login mode switch (section 10): "guest" is used now; "phone" is a
// ready-to-enable path that requires the Blaze plan. Nothing else changes —
// AuthProvider exposes the same interface either way.

export const AUTH_MODE = (import.meta.env.VITE_AUTH_MODE || 'guest').trim().toLowerCase();

export function isPhoneMode() {
  return AUTH_MODE === 'phone';
}

export function isGuestMode() {
  return !isPhoneMode();
}

// India-only phone sign-in (+91). Used only in phone mode.
export function toE164India(phone10) {
  const digits = String(phone10 || '').replace(/\D/g, '').slice(-10);
  return `+91${digits}`;
}

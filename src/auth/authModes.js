// Login mode switch: "account" (default) = Google + Email/Password with
// email verification. "phone" is a ready-to-enable path that requires the
// Blaze plan and stays disabled until then. Nothing else changes —
// AuthProvider exposes the same interface either way.

export const AUTH_MODE = (import.meta.env.VITE_AUTH_MODE || 'account').trim().toLowerCase();

export function isPhoneMode() {
  return AUTH_MODE === 'phone';
}

export function isAccountMode() {
  return !isPhoneMode();
}

// Backwards-compatible alias (older screens imported isGuestMode): account
// mode is NOT guest mode — there is no anonymous sign-in any more.
export function isGuestMode() {
  return isAccountMode();
}

// India-only phone sign-in (+91). Used only in phone mode.
export function toE164India(phone10) {
  const digits = String(phone10 || '').replace(/\D/g, '').slice(-10);
  return `+91${digits}`;
}

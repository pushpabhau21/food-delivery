// pwaInstall — pure helpers for the "Download app" banner (no React, no
// real browser globals required, so these are unit-testable with plain
// mock objects). The banner itself lives in components/InstallAppButton.jsx.

export const INSTALL_DISMISSED_KEY = 'dhk_install_dismissed_at';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Coerce a Date / number / undefined "now" into epoch milliseconds. */
function toMs(value, fallback) {
  const ms = value instanceof Date ? value.getTime() : value == null ? NaN : Number(value);
  return Number.isFinite(ms) ? ms : fallback;
}

/**
 * True when the app is already running installed (full screen).
 * Checks the standard display-mode media query and the iOS-only
 * `navigator.standalone` flag. Guards a missing/throwing matchMedia.
 */
export function isStandalone(win) {
  if (!win) return false;
  try {
    if (typeof win.matchMedia === 'function') {
      const query = win.matchMedia('(display-mode: standalone)');
      if (query && query.matches) return true;
    }
  } catch {
    // Ignore: fall through to the navigator flag below.
  }
  try {
    return Boolean(win.navigator && win.navigator.standalone === true);
  } catch {
    return false;
  }
}

/**
 * True if the user dismissed the banner within the last `days` days.
 * `storage` is any object with getItem (e.g. localStorage); it may be
 * null or throw (private mode, blocked storage) — both mean "not dismissed".
 */
export function isDismissedRecently(storage, now, days = 7) {
  if (!storage || typeof storage.getItem !== 'function') return false;
  let raw;
  try {
    raw = storage.getItem(INSTALL_DISMISSED_KEY);
  } catch {
    return false;
  }
  if (raw == null || raw === '') return false;
  let dismissedAt = Number(raw);
  if (!Number.isFinite(dismissedAt)) dismissedAt = Date.parse(String(raw));
  if (!Number.isFinite(dismissedAt)) return false;
  const windowDays = typeof days === 'number' && Number.isFinite(days) && days >= 0 ? days : 7;
  return toMs(now, Date.now()) - dismissedAt < windowDays * DAY_MS;
}

/** Remember when the banner was dismissed. Never throws. */
export function rememberDismissed(storage, now) {
  if (!storage || typeof storage.setItem !== 'function') return;
  try {
    storage.setItem(INSTALL_DISMISSED_KEY, String(toMs(now, Date.now())));
  } catch {
    // Storage unavailable — the banner simply may show again next visit.
  }
}

/** The banner shows only with an install prompt, not installed, not dismissed. */
export function shouldShowInstall(input = {}) {
  const { hasPrompt, standalone, dismissed } = input || {};
  return Boolean(hasPrompt && !standalone && !dismissed);
}

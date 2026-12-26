import { describe, it, expect } from 'vitest';
import {
  INSTALL_DISMISSED_KEY,
  isStandalone,
  isDismissedRecently,
  rememberDismissed,
  shouldShowInstall,
} from '../pwaInstall.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const NOW = 1_800_000_000_000;

/** Plain in-memory Storage-like mock (no real browser APIs). */
function memoryStorage(initial = {}) {
  const data = { ...initial };
  return {
    data,
    getItem: (key) => (key in data ? data[key] : null),
    setItem: (key, value) => {
      data[key] = String(value);
    },
  };
}

const throwingStorage = {
  getItem() {
    throw new Error('storage blocked');
  },
  setItem() {
    throw new Error('storage blocked');
  },
};

describe('INSTALL_DISMISSED_KEY', () => {
  it('is the agreed localStorage key', () => {
    expect(INSTALL_DISMISSED_KEY).toBe('dhk_install_dismissed_at');
  });
});

describe('isStandalone', () => {
  it('is true when the display-mode media query matches', () => {
    const win = { matchMedia: () => ({ matches: true }), navigator: {} };
    expect(isStandalone(win)).toBe(true);
  });

  it('is true for the iOS navigator.standalone flag', () => {
    expect(isStandalone({ navigator: { standalone: true } })).toBe(true);
    expect(
      isStandalone({ matchMedia: () => ({ matches: false }), navigator: { standalone: true } }),
    ).toBe(true);
  });

  it('is false when neither signal says standalone', () => {
    expect(isStandalone({ matchMedia: () => ({ matches: false }), navigator: {} })).toBe(false);
    expect(isStandalone({ matchMedia: () => ({ matches: false }), navigator: { standalone: false } })).toBe(false);
  });

  it('guards a missing matchMedia', () => {
    expect(isStandalone({ navigator: {} })).toBe(false);
    expect(isStandalone({})).toBe(false);
  });

  it('guards a throwing matchMedia', () => {
    const win = {
      matchMedia() {
        throw new Error('no matchMedia');
      },
      navigator: { standalone: true },
    };
    expect(isStandalone(win)).toBe(true);
  });

  it('is false for a missing window', () => {
    expect(isStandalone(null)).toBe(false);
    expect(isStandalone(undefined)).toBe(false);
  });
});

describe('isDismissedRecently', () => {
  it('is false with no storage', () => {
    expect(isDismissedRecently(null, NOW)).toBe(false);
    expect(isDismissedRecently(undefined, NOW)).toBe(false);
  });

  it('is false with throwing storage', () => {
    expect(isDismissedRecently(throwingStorage, NOW)).toBe(false);
  });

  it('is false when nothing was stored', () => {
    expect(isDismissedRecently(memoryStorage(), NOW)).toBe(false);
    expect(isDismissedRecently(memoryStorage({ [INSTALL_DISMISSED_KEY]: '' }), NOW)).toBe(false);
  });

  it('is true for a recent dismissal (1 day ago)', () => {
    const storage = memoryStorage({ [INSTALL_DISMISSED_KEY]: String(NOW - DAY_MS) });
    expect(isDismissedRecently(storage, NOW)).toBe(true);
  });

  it('is false for an old dismissal (8 days ago, default 7)', () => {
    const storage = memoryStorage({ [INSTALL_DISMISSED_KEY]: String(NOW - 8 * DAY_MS) });
    expect(isDismissedRecently(storage, NOW)).toBe(false);
  });

  it('respects the days window', () => {
    const storage = memoryStorage({ [INSTALL_DISMISSED_KEY]: String(NOW - 10 * DAY_MS) });
    expect(isDismissedRecently(storage, NOW)).toBe(false);
    expect(isDismissedRecently(storage, NOW, 14)).toBe(true);
  });

  it('is false for an invalid stored value', () => {
    const storage = memoryStorage({ [INSTALL_DISMISSED_KEY]: 'not-a-timestamp' });
    expect(isDismissedRecently(storage, NOW)).toBe(false);
  });

  it('accepts a Date for now and an ISO string in storage', () => {
    const storage = memoryStorage({
      [INSTALL_DISMISSED_KEY]: new Date(NOW - DAY_MS).toISOString(),
    });
    expect(isDismissedRecently(storage, new Date(NOW))).toBe(true);
  });
});

describe('rememberDismissed', () => {
  it('writes the timestamp under the dismissed key', () => {
    const storage = memoryStorage();
    rememberDismissed(storage, NOW);
    expect(storage.data[INSTALL_DISMISSED_KEY]).toBe(String(NOW));
    // Round-trip: the banner stays hidden right after dismissing.
    expect(isDismissedRecently(storage, NOW)).toBe(true);
  });

  it('accepts a Date now', () => {
    const storage = memoryStorage();
    rememberDismissed(storage, new Date(NOW));
    expect(storage.data[INSTALL_DISMISSED_KEY]).toBe(String(NOW));
  });

  it('does not throw with no storage', () => {
    expect(() => rememberDismissed(null, NOW)).not.toThrow();
    expect(() => rememberDismissed(undefined, NOW)).not.toThrow();
  });

  it('does not throw with throwing storage', () => {
    expect(() => rememberDismissed(throwingStorage, NOW)).not.toThrow();
  });
});

describe('shouldShowInstall', () => {
  it('shows only with a prompt, not standalone, not dismissed', () => {
    expect(shouldShowInstall({ hasPrompt: true, standalone: false, dismissed: false })).toBe(true);
  });

  it('hides without a prompt (iPhone, in-app browsers, desktop)', () => {
    expect(shouldShowInstall({ hasPrompt: false, standalone: false, dismissed: false })).toBe(false);
    expect(shouldShowInstall({ hasPrompt: null, standalone: false, dismissed: false })).toBe(false);
  });

  it('hides when already installed', () => {
    expect(shouldShowInstall({ hasPrompt: true, standalone: true, dismissed: false })).toBe(false);
  });

  it('hides when recently dismissed', () => {
    expect(shouldShowInstall({ hasPrompt: true, standalone: false, dismissed: true })).toBe(false);
  });

  it('hides for empty or missing input', () => {
    expect(shouldShowInstall({})).toBe(false);
    expect(shouldShowInstall()).toBe(false);
  });
});

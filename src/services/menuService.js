// menuService — the whole menu lives in ONE document (menu/current) so the
// customer home page costs about 2 reads (section 8).

import { doc, getDoc, onSnapshot, runTransaction, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db } from '../firebase.js';
import { buildSeedMenu } from '../data/seedMenu.js';
import { buildSeedSettings } from '../data/seedSettings.js';
import { SEED_COUPONS } from '../data/seedCoupons.js';

export const menuRef = () => doc(db, 'menu', 'current');
export const settingsRef = () => doc(db, 'settings', 'store');

// Thrown when two admins edit the menu at the same time (section 7.6).
export class MenuConflictError extends Error {
  constructor() {
    super('Menu was changed elsewhere. Reload.');
    this.name = 'MenuConflictError';
  }
}

/** Live menu subscription; cb(null) while the document does not exist. */
export function subscribeMenu(cb, onError) {
  return onSnapshot(
    menuRef(),
    (snap) => cb(snap.exists() ? snap.data() : null),
    (err) => onError && onError(err)
  );
}

export async function getMenu() {
  const snap = await getDoc(menuRef());
  return snap.exists() ? snap.data() : null;
}

/**
 * Save the menu with an optimistic-concurrency check on `version`
 * so two admins cannot silently overwrite each other.
 */
export async function saveMenu(menuData, expectedVersion) {
  await runTransaction(db, async (tx) => {
    const ref = menuRef();
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new MenuConflictError();
    const current = snap.data();
    if (typeof expectedVersion === 'number' && current.version !== expectedVersion) {
      throw new MenuConflictError();
    }
    tx.set(ref, {
      ...menuData,
      version: (current.version || 0) + 1,
      updatedAt: serverTimestamp(),
    });
  });
}

/**
 * One-time owner action shown only while menu/current is missing (section 7.6):
 * seeds categories + items, default settings and the three coupons.
 */
export async function loadDefaultMenu() {
  const existing = await getDoc(menuRef());
  if (existing.exists()) throw new Error('Default menu is already loaded.');

  const batch = writeBatch(db);

  const menu = buildSeedMenu();
  batch.set(menuRef(), { ...menu, updatedAt: serverTimestamp() });

  const settings = buildSeedSettings();
  batch.set(settingsRef(), { ...settings, updatedAt: serverTimestamp() });

  for (const c of SEED_COUPONS) {
    const { code, ...rest } = c;
    batch.set(doc(db, 'coupons', code.toUpperCase()), rest);
  }

  await batch.commit();
}

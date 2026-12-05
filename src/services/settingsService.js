// settingsService — read/update settings/store (single document).
// Writes are owner-only (enforced by firestore.rules).

import { doc, onSnapshot, updateDoc, serverTimestamp, getDoc } from 'firebase/firestore';
import { db } from '../firebase.js';

export const settingsRef = () => doc(db, 'settings', 'store');

/** Live subscription; cb receives null when the document does not exist yet. */
export function subscribeSettings(cb, onError) {
  return onSnapshot(
    settingsRef(),
    (snap) => cb(snap.exists() ? snap.data() : null),
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function getSettings() {
  const snap = await getDoc(settingsRef());
  return snap.exists() ? snap.data() : null;
}

/** Partial save (each settings section saves independently in the admin). */
export async function saveSettings(partial) {
  await updateDoc(settingsRef(), { ...partial, updatedAt: serverTimestamp() });
}

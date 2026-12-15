// userService — customer profile and saved addresses.

import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../firebase.js';

const userRef = (uid) => doc(db, 'users', uid);
const addressesCol = (uid) => collection(db, 'users', uid, 'addresses');

export async function updateProfile(uid, { name, phone }) {
  const patch = {};
  if (name !== undefined) patch.name = String(name).trim();
  if (phone !== undefined) patch.phone = String(phone).trim();
  await updateDoc(userRef(uid), patch);
}

export async function setJainPreference(uid, on) {
  await updateDoc(userRef(uid), { preferences: { jain: Boolean(on) } });
}

export function subscribeAddresses(uid, cb, onError) {
  if (!uid) return () => {};
  const q = query(addressesCol(uid), orderBy('createdAt', 'desc'), limit(30));
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
    (err) => onError && onError(err)
  );
}

export async function addAddress(uid, address) {
  const ref = await addDoc(addressesCol(uid), {
    ...address,
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

/**
 * Overwrite the customer's ONE saved address with the latest checkout details
 * and bump lastUsedAt. Old orders/addresses without `altPhone` are fine: the
 * caller always passes a string ('' when empty).
 */
export async function updateAddress(uid, addressId, address) {
  await updateDoc(doc(db, 'users', uid, 'addresses', addressId), {
    ...address,
    lastUsedAt: serverTimestamp(),
  });
}

export async function deleteAddress(uid, addressId) {
  await deleteDoc(doc(db, 'users', uid, 'addresses', addressId));
}

/** "Delete my data" request (section 4.8) — create-only for the customer. */
export async function createDataRequest({ uid, name, phone }) {
  await addDoc(collection(db, 'dataRequests'), {
    uid,
    name: name || '',
    phone: phone || '',
    status: 'pending',
    createdAt: serverTimestamp(),
  });
}

// adminService — admin identity, audit log, customers, team and data requests.

import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  getCountFromServer,
} from 'firebase/firestore';
import { db, auth } from '../firebase.js';
import { isAdminRole } from '../lib/authHelpers.js';

export const adminRef = (uid) => doc(db, 'admins', uid);
export const logsCol = () => collection(db, 'adminLogs');
export const usersCol = () => collection(db, 'users');
export const dataRequestsCol = () => collection(db, 'dataRequests');

/**
 * Verify the signed-in user is an admin (section 7.1).
 * Requires BOTH an admins/{uid} document with role 'owner' or 'staff' AND
 * the password provider. A 'removed' (or any other) role returns null —
 * a removed team member loses access here and in firestore.rules.
 * @returns {Promise<{uid:string, role:string, email:string, name:string}|null>}
 */
export async function fetchAdminProfile() {
  if (!auth) return null;
  const user = auth.currentUser;
  if (!user) return null;
  const provider = user.providerData?.[0]?.providerId;
  if (provider !== 'password') return null;
  const snap = await getDoc(adminRef(user.uid));
  if (!snap.exists()) return null;
  const data = snap.data();
  if (!isAdminRole(data.role)) return null;
  return { uid: user.uid, ...data };
}

/** Append an audit entry for every status change / sensitive action (7.3). */
export async function logAdminAction({ adminUid, action, orderId = null, detail = null }) {
  await addDoc(logsCol(), {
    adminUid,
    action,
    orderId,
    detail,
    at: serverTimestamp(),
  });
}

/** Customers page: profile list + per-customer stats (read-only, 7.8). */
export async function fetchCustomers(search = '', pageSize = 100) {
  const snap = await getDocs(query(usersCol(), orderBy('createdAt', 'desc'), limit(pageSize)));
  let users = snap.docs.map((d) => ({ uid: d.id, ...d.data() }));
  if (search.trim()) {
    const s = search.trim().toLowerCase();
    users = users.filter(
      (u) =>
        String(u.name || '').toLowerCase().includes(s) ||
        String(u.email || '').toLowerCase().includes(s) ||
        String(u.phone || '').includes(s.replace(/\D/g, ''))
    );
  }
  return users;
}

/** Per-customer order stats via count queries (cheap, uid-constrained). */
export async function fetchCustomerStats(uid) {
  try {
    const [countSnap, spentSnap] = await Promise.all([
      getCountFromServer(query(collection(db, 'orders'), where('uid', '==', uid))),
      // Total spent: admin can list the customer's orders and sum non-cancelled totals.
      getDocs(query(collection(db, 'orders'), where('uid', '==', uid), orderBy('createdAt', 'desc'), limit(100))),
    ]);
    let spent = 0;
    let lastOrderAt = null;
    for (const d of spentSnap.docs) {
      const o = d.data();
      if (o.status !== 'cancelled' && o.status !== 'rejected') {
        spent += Number(o.pricing?.total || 0);
      }
      if (!lastOrderAt || (o.createdAt && o.createdAt.toMillis() > lastOrderAt)) {
        lastOrderAt = o.createdAt?.toMillis() || lastOrderAt;
      }
    }
    return { orders: countSnap.data().count, spent, lastOrderAt };
  } catch {
    return { orders: 0, spent: 0, lastOrderAt: null };
  }
}

/** Team page (owner): list all admins. */
export async function fetchTeam() {
  const snap = await getDocs(query(collection(db, 'admins'), limit(50)));
  return snap.docs.map((d) => ({ uid: d.id, ...d.data() }));
}

/** Owner adds a staff member by pasting the UID created in the Firebase console. */
export async function addTeamMember({ uid, role, email, name }) {
  // setDoc (create): the admins/{uid} document does not exist yet — the
  // owner pastes the UID of a user already created in Firebase Authentication.
  await setDoc(adminRef(uid), {
    role,
    email: email || '',
    name: name || '',
    createdAt: serverTimestamp(),
  });
}

export async function removeTeamMember(uid) {
  // Lock-out protection (also enforced in firestore.rules + the Team UI):
  // an owner can never remove themselves.
  if (auth?.currentUser && uid === auth.currentUser.uid) {
    throw new Error('You cannot remove yourself. Ask another owner to remove your access.');
  }
  await updateDoc(adminRef(uid), { role: 'removed' });
}

/** Live "delete my data" requests (owner/staff). */
export function subscribeDataRequests(cb, onError) {
  const q = query(dataRequestsCol(), orderBy('createdAt', 'desc'), limit(50));
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
    (err) => onError && onError(err)
  );
}

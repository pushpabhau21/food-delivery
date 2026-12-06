// orderService — every business-critical order write goes through here so it
// can later be swapped for a callable Cloud Function (section 14).
//
// Spark-plan notes:
// - Order creation is a BATCHED write: orders/{id} + users/{uid}.lastOrderAt
//   (the anti-spam handshake required by firestore.rules, section 9.2).
// - Prices are validated in the browser here; full server-side price checks
//   arrive with Blaze (see docs/BLAZE_UPGRADE.md).

import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
  startAfter,
  where,
  writeBatch,
  getCountFromServer,
} from 'firebase/firestore';
import { db } from '../firebase.js';
import { generateOrderId, isValidOrderId } from '../lib/orderId.js';
import { CREATEABLE_STATUSES, ALLOWED_TRANSITIONS } from '../config/constants.js';

export const orderRef = (orderId) => doc(db, 'orders', orderId);
export const ordersCol = () => collection(db, 'orders');

/** Thrown when a status change is not allowed (section 6.6). */
export class InvalidTransitionError extends Error {
  constructor(from, to) {
    super(`Cannot move an order from "${from}" to "${to}".`);
    this.name = 'InvalidTransitionError';
  }
}

/**
 * Create an order (customer, prepaid or COD).
 * Idempotency: the caller disables the Proceed button while this runs (9.9).
 * The order ID IS the document ID; we probe for collisions and retry up to 5 times.
 *
 * @param {Object} input
 * @param {string} input.uid      creator's auth uid
 * @param {Object} input.order    full order document (section 6.2 fields minus timestamps)
 * @returns {Promise<string>} orderId
 */
export async function createOrder({ uid, order }) {
  if (!uid) throw new Error('You must be signed in to place an order.');
  const status = order?.status;
  if (!CREATEABLE_STATUSES.includes(status)) {
    throw new Error('Invalid order status.');
  }
  if (order.uid !== uid) throw new Error('Order owner mismatch.');

  let lastError = null;
  for (let attempt = 0; attempt < 5; attempt++) {
    const orderId = generateOrderId();
    if (!isValidOrderId(orderId)) continue;

    // Cheap collision probe (rules also deny overwriting an existing ID).
    let probe;
    try {
      probe = await getDoc(orderRef(orderId));
    } catch (err) {
      err.step = 'probe';
      throw err;
    }
    if (probe.exists()) {
      lastError = new Error('Order ID collision, retrying…');
      continue;
    }

    try {
      const batch = writeBatch(db);
      batch.set(orderRef(orderId), {
        ...order,
        orderId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      // Anti-spam handshake: rules require lastOrderAt == request.time here,
      // and the PREVIOUS value must be missing or ≥ 10 s old.
      batch.update(doc(db, 'users', uid), { lastOrderAt: serverTimestamp() });
      await batch.commit();
      return orderId;
    } catch (err) {
      // A commit is atomic: the SDK cannot say which of its writes failed.
      err.step = 'batch-orders+batch-users';
      lastError = err;
      //  already-exists → retry with a fresh ID; anything else → rethrow.
      if (!isAlreadyExists(err)) throw err;
    }
  }
  throw lastError || new Error('Could not create your order. Please try again.');
}

function isAlreadyExists(err) {
  const code = err?.code || '';
  return code === 'already-exists' || /already exists/i.test(err?.message || '');
}

/** Live single-order subscription (order detail, admin detail). */
export function subscribeOrder(orderId, cb, onError) {
  return onSnapshot(
    orderRef(orderId),
    (snap) => cb(snap.exists() ? { id: snap.id, ...snap.data() } : null),
    (err) => onError && onError(err)
  );
}

/** The signed-in customer's orders, newest first, max 50 (section 8). */
export function subscribeMyOrders(uid, cb, onError) {
  const q = query(ordersCol(), where('uid', '==', uid), orderBy('createdAt', 'desc'), limit(50));
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
    (err) => onError && onError(err)
  );
}

/**
 * Admin order list. `filter` = 'needs' | 'unpaid' | 'active' | 'completed' | 'cancelled' | 'all'.
 * 'needs' = payment_submitted + placed (the alert/badge set). 'unpaid' =
 * awaiting_payment (prepaid checkouts the customer never confirmed — mostly
 * abandoned, never alerted). Newest first, 100 per page (section 7.3).
 */
export function adminOrdersQuery(filter, pageSize = 100, cursor = null) {
  const statusSets = {
    needs: ['payment_submitted', 'placed'],
    unpaid: ['awaiting_payment'],
    active: ['confirmed', 'preparing', 'out_for_delivery'],
    completed: ['delivered'],
    cancelled: ['rejected', 'cancelled'],
    all: null,
  };
  const statuses = statusSets[filter] || null;
  const clauses = [];
  if (statuses) clauses.push(where('status', 'in', statuses));
  clauses.push(orderBy('createdAt', 'desc'), limit(pageSize));
  const q = query(ordersCol(), ...clauses);
  return cursor ? query(ordersCol(), ...clauses.slice(0, -2), orderBy('createdAt', 'desc'), limit(pageSize), startAfter(cursor)) : q;
}

export function subscribeAdminOrders(filter, cb, onError, pageSize = 100) {
  return onSnapshot(
    adminOrdersQuery(filter, pageSize),
    (snap) => cb({ orders: snap.docs.map((d) => ({ id: d.id, ...d.data() })), cursor: snap.docs[snap.docs.length - 1] || null }),
    (err) => onError && onError(err)
  );
}

/** Orders from the last N days for the dashboard/reports (bounded read). */
export async function fetchRecentOrders(days = 7) {
  const since = new Date(Date.now() - days * 86400000);
  const q = query(ordersCol(), where('createdAt', '>=', since), orderBy('createdAt', 'desc'), limit(500));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/** Orders in a date range for reports (bounded by the chosen range). */
export async function fetchOrdersBetween(fromDate, toDate) {
  const q = query(ordersCol(), where('createdAt', '>=', fromDate), where('createdAt', '<=', toDate), orderBy('createdAt', 'asc'), limit(1000));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/**
 * Admin status change with an audit trail.
 * Appends to statusHistory inside a transaction and validates the transition.
 */
export async function updateOrderStatus({ orderId, to, by, note = null, adminNote, rejectReason, extra = {} }) {
  await runTransaction(db, async (tx) => {
    const ref = orderRef(orderId);
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('Order not found.');
    const order = snap.data();
    const from = order.status;
    const allowed = ALLOWED_TRANSITIONS[from] || [];
    if (!allowed.includes(to)) throw new InvalidTransitionError(from, to);

    const history = Array.isArray(order.statusHistory) ? order.statusHistory : [];
    tx.update(ref, {
      status: to,
      statusHistory: [
        ...history,
        // Timestamp.now(): serverTimestamp() is not allowed inside arrays.
        { status: to, at: Timestamp.now(), by: by || 'admin', note: note || null },
      ],
      updatedAt: serverTimestamp(),
      ...(adminNote !== undefined ? { adminNote } : {}),
      ...(rejectReason !== undefined ? { rejectReason } : {}),
      ...extra,
    });
  });
}

/** Admin-only internal note (does not change status or history). */
export async function updateOrderNote(orderId, note) {
  await runTransaction(db, async (tx) => {
    const ref = orderRef(orderId);
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('Order not found.');
    tx.update(ref, {
      adminNote: note || null,
      updatedAt: serverTimestamp(),
    });
  });
}

/** Customer submits an optional UTR once, while status is payment_submitted. */
export async function submitUtr(orderId, utr) {
  const ref = orderRef(orderId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('Order not found.');
    const order = snap.data();
    if (order.status !== 'payment_submitted') throw new Error('This order is no longer awaiting verification.');
    if (order.payment?.utr) throw new Error('UTR was already submitted for this order.');
    tx.update(ref, {
      payment: { ...order.payment, utr: String(utr).trim() },
      updatedAt: serverTimestamp(),
    });
  });
}

/** Customer confirms they have paid: awaiting_payment → payment_submitted (optional 12-digit UTR). */
export async function confirmPaymentSubmitted({ orderId, utr = '' }) {
  const cleanUtr = String(utr || '').trim() || null;
  await runTransaction(db, async (tx) => {
    const ref = doc(db, 'orders', orderId);
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('Order not found');
    const data = snap.data();
    if (data.status !== 'awaiting_payment') {
      throw new Error('This order is no longer awaiting payment.');
    }
    const history = Array.isArray(data.statusHistory) ? data.statusHistory : [];
    const payment = { ...(data.payment || {}), utr: cleanUtr };
    tx.update(ref, {
      status: 'payment_submitted',
      payment,
      statusHistory: [
        ...history,
        { status: 'payment_submitted', by: 'customer', at: Timestamp.now() },
      ],
      updatedAt: serverTimestamp(),
    });
  });
}

/** Customer cancels their own unpaid order: awaiting_payment → cancelled. */
export async function cancelMyUnpaidOrder({ orderId }) {
  await runTransaction(db, async (tx) => {
    const ref = doc(db, 'orders', orderId);
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('Order not found');
    const data = snap.data();
    if (data.status !== 'awaiting_payment') {
      throw new Error('Only unpaid orders can be cancelled here.');
    }
    const history = Array.isArray(data.statusHistory) ? data.statusHistory : [];
    tx.update(ref, {
      status: 'cancelled',
      statusHistory: [
        ...history,
        { status: 'cancelled', by: 'customer', at: Timestamp.now() },
      ],
      updatedAt: serverTimestamp(),
    });
  });
}

/** Count of non-cancelled orders using a coupon (admin/validation helper). */
export async function countCouponUses(code) {
  const q = query(ordersCol(), where('couponCode', '==', code), where('status', 'not-in', ['cancelled', 'rejected']));
  const snap = await getCountFromServer(q);
  return snap.data().count;
}

/** Count of the customer's own non-cancelled orders (first-order checks). */
export async function countMyRealOrders(uid) {
  const q = query(ordersCol(), where('uid', '==', uid), where('status', 'not-in', ['cancelled', 'rejected']));
  const snap = await getCountFromServer(q);
  return snap.data().count;
}

/** How many of the customer's own orders already used this coupon. */
export async function countMyCouponUses(uid, code) {
  const q = query(
    ordersCol(),
    where('uid', '==', uid),
    where('couponCode', '==', code),
    where('status', 'not-in', ['cancelled', 'rejected'])
  );
  const snap = await getCountFromServer(q);
  return snap.data().count;
}

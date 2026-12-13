// Shared constants: status labels, order-id charset, regexes.
// Kept in one small file so every screen uses exactly the same copy.

// Order status → customer-facing timeline label (section 6.6).
export const STATUS_LABELS = {
  awaiting_payment: 'Awaiting Payment',
  payment_submitted: 'Payment Verification Pending',
  placed: 'Order Placed',
  confirmed: 'Order Confirmed',
  preparing: 'Preparing',
  out_for_delivery: 'Out for Delivery',
  delivered: 'Delivered',
  rejected: 'Payment Not Received',
  cancelled: 'Cancelled',
};

// Order status → chip text used in lists.
export const STATUS_CHIPS = {
  awaiting_payment: 'Awaiting Payment',
  payment_submitted: 'Pending Verification',
  placed: 'Awaiting Confirmation',
  confirmed: 'Confirmed',
  preparing: 'Preparing',
  out_for_delivery: 'On the way',
  delivered: 'Delivered',
  rejected: 'Payment Issue',
  cancelled: 'Cancelled',
};

// Timeline steps shown on the order-detail page, in order.
export const TIMELINE_STEPS = [
  { status: 'awaiting_payment', description: 'Waiting for your payment.' },
  { status: 'payment_submitted', description: 'We are checking your payment.' },
  { status: 'confirmed', description: 'Your order is confirmed.' },
  { status: 'preparing', description: 'The kitchen is preparing your food.' },
  { status: 'out_for_delivery', description: 'Your order is on the way.' },
  { status: 'delivered', description: 'Delivered. Enjoy your meal!' },
];

// COD orders start life with "Order Placed" as the first step instead.
export const TIMELINE_STEPS_COD = [
  { status: 'placed', description: 'We are processing your order.' },
  { status: 'confirmed', description: 'Your order is confirmed.' },
  { status: 'preparing', description: 'The kitchen is preparing your food.' },
  { status: 'out_for_delivery', description: 'Your order is on the way.' },
  { status: 'delivered', description: 'Delivered. Enjoy your meal!' },
];

// Allowed status transitions (enforced in the admin UI and in firestore.rules).
export const ALLOWED_TRANSITIONS = {
  awaiting_payment: ['payment_submitted', 'cancelled'],
  payment_submitted: ['confirmed', 'rejected', 'cancelled'],
  placed: ['confirmed', 'rejected', 'cancelled'],
  confirmed: ['preparing', 'cancelled'],
  preparing: ['out_for_delivery', 'cancelled'],
  out_for_delivery: ['delivered', 'cancelled'],
  delivered: [],
  rejected: [],
  cancelled: [],
};

// Order id: DHK- + 6 chars. Charset excludes O, I, 0, 1 so ids are never misread.
export const ORDER_ID_CHARSET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const ORDER_ID_REGEX = /^DHK-[A-HJ-NP-Z2-9]{6}$/;

// Input validation regexes (used by both the client and firestore.rules).
export const NAME_REGEX = /^[\p{L}\p{N}][\p{L}\p{N} ._'-]{1,59}$/u;
export const PHONE_REGEX = /^[6-9][0-9]{9}$/;
export const PINCODE_REGEX = /^[0-9]{6}$/;
export const VPA_REGEX = /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/;
export const COUPON_CODE_REGEX = /^[A-Z0-9_-]{3,20}$/;
export const UTR_REGEX = /^[A-Za-z0-9]{8,30}$/;
export const MAX_ADDRESS_LEN = 300;
export const MAX_LANDMARK_LEN = 100;
export const MAX_NAME_LEN = 60;

// Statuses a customer is allowed to create an order with.
export const CREATEABLE_STATUSES = ['awaiting_payment', 'placed'];

// Version shown on the Account page.
export const APP_VERSION = 'DHK app v1.0.0';

// localStorage keys (wrapped in try/catch everywhere they are used).
export const LS_KEYS = {
  cart: 'dhk_cart_v1',
  alerts: 'dhk_alerts_v1',
};

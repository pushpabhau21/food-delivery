import { describe, it, expect } from 'vitest';
import {
  STATUS_LABELS,
  STATUS_CHIPS,
  TIMELINE_STEPS,
  TIMELINE_STEPS_COD,
  ALLOWED_TRANSITIONS,
  CREATEABLE_STATUSES,
} from '../../config/constants.js';

// Fix 2: prepaid orders are created as awaiting_payment and only reach the
// kitchen after the customer confirms payment. These tests pin the status
// table so the UI, the rules and the tests can never drift apart.
describe('awaiting_payment status (Fix 2)', () => {
  it('has a label and chip', () => {
    expect(STATUS_LABELS.awaiting_payment).toBe('Awaiting Payment');
    expect(STATUS_CHIPS.awaiting_payment).toBe('Awaiting Payment');
  });

  // Part 1: a submitted payment is PENDING verification — never "confirmed" and
  // never worded as if the money was received.
  it('payment_submitted reads as pending verification everywhere', () => {
    expect(STATUS_LABELS.payment_submitted).toBe('Payment Verification Pending');
    expect(STATUS_CHIPS.payment_submitted).toBe('Pending Verification');
    expect(STATUS_LABELS.rejected).toBe('Payment Not Received');
    expect(STATUS_CHIPS.placed).toBe('Awaiting Confirmation');
  });

  it('is createable (prepaid checkouts start unpaid)', () => {
    expect(CREATEABLE_STATUSES).toContain('awaiting_payment');
    expect(CREATEABLE_STATUSES).toContain('placed');
    // payment_submitted is NO LONGER createable — it is only reachable via
    // the customer confirming payment on the Pay page.
    expect(CREATEABLE_STATUSES).not.toContain('payment_submitted');
  });

  it('transitions: awaiting_payment → payment_submitted | cancelled only', () => {
    expect(ALLOWED_TRANSITIONS.awaiting_payment).toEqual(['payment_submitted', 'cancelled']);
  });

  it('everything after payment_submitted is unchanged', () => {
    expect(ALLOWED_TRANSITIONS.payment_submitted).toEqual(['confirmed', 'rejected', 'cancelled']);
    expect(ALLOWED_TRANSITIONS.placed).toEqual(['confirmed', 'rejected', 'cancelled']);
    expect(ALLOWED_TRANSITIONS.confirmed).toEqual(['preparing', 'cancelled']);
    expect(ALLOWED_TRANSITIONS.preparing).toEqual(['out_for_delivery', 'cancelled']);
    expect(ALLOWED_TRANSITIONS.out_for_delivery).toEqual(['delivered', 'cancelled']);
    expect(ALLOWED_TRANSITIONS.delivered).toEqual([]);
    expect(ALLOWED_TRANSITIONS.rejected).toEqual([]);
    expect(ALLOWED_TRANSITIONS.cancelled).toEqual([]);
  });

  it('prepaid timeline starts with the customer payment step', () => {
    expect(TIMELINE_STEPS[0].status).toBe('awaiting_payment');
    expect(TIMELINE_STEPS[0].description).toBe('Waiting for your payment.');
    expect(TIMELINE_STEPS[1].status).toBe('payment_submitted');
    expect(TIMELINE_STEPS[1].description).toBe('We are checking your payment.');
  });

  it('COD timeline is unchanged (starts with placed)', () => {
    expect(TIMELINE_STEPS_COD[0].status).toBe('placed');
    expect(TIMELINE_STEPS_COD.map((s) => s.status)).toEqual([
      'placed',
      'confirmed',
      'preparing',
      'out_for_delivery',
      'delivered',
    ]);
  });
});

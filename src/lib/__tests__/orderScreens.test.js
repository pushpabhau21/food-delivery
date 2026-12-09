import { describe, it, expect } from 'vitest';
import { orderDoneScreen, isUnverifiedStatus } from '../orderScreens.js';

// Part 1: the customer must never be told the payment/order is confirmed before
// the restaurant verifies the money.
describe('orderDoneScreen — payment verification wording', () => {
  it('payment_submitted = WAITING FOR PAYMENT VERIFICATION, amber clock, no celebration', () => {
    const s = orderDoneScreen('payment_submitted');
    expect(s.heading).toBe('WAITING FOR PAYMENT VERIFICATION');
    expect(s.tone).toBe('amber');
    expect(s.icon).toBe('clock');
    expect(s.text).toBe(
      'The restaurant is checking your payment. This usually takes a few minutes. ' +
        'This page updates automatically — you do not need to refresh.'
    );
    const everything = `${s.overline} ${s.heading} ${s.text}`.toUpperCase();
    expect(everything).not.toContain('CONGRATULATIONS');
    expect(everything).not.toContain('CONFIRMED');
    expect(everything).not.toContain('PAYMENT SUBMITTED');
  });

  it('confirmed (and later) = ORDER CONFIRMED with a green tick and the ETA', () => {
    for (const status of ['confirmed', 'preparing', 'out_for_delivery', 'delivered']) {
      const s = orderDoneScreen(status, { eta: '25–35 mins' });
      expect(s.heading).toBe('ORDER CONFIRMED');
      expect(s.tone).toBe('green');
      expect(s.icon).toBe('check');
      expect(s.text).toContain('25–35 mins');
    }
  });

  it('rejected = PAYMENT NOT RECEIVED in red, with the admin reason', () => {
    const s = orderDoneScreen('rejected', { rejectReason: 'Amount did not match ₹450.' });
    expect(s.heading).toBe('PAYMENT NOT RECEIVED');
    expect(s.tone).toBe('red');
    expect(s.text).toContain('Amount did not match ₹450.');
    expect(s.icon).not.toBe('check');
  });

  it('COD placed = ORDER PLACED, waiting for confirmation (live)', () => {
    const s = orderDoneScreen('placed');
    expect(s.heading).toBe('ORDER PLACED');
    expect(s.text).toContain('Waiting for the restaurant to confirm');
    expect(s.icon).toBe('clock');
  });

  it('awaiting_payment = WAITING FOR YOUR PAYMENT', () => {
    expect(orderDoneScreen('awaiting_payment').heading).toBe('WAITING FOR YOUR PAYMENT');
    expect(orderDoneScreen('awaiting_payment').tone).toBe('amber');
  });

  it('cancelled = ORDER CANCELLED', () => {
    expect(orderDoneScreen('cancelled').heading).toBe('ORDER CANCELLED');
  });

  it('only unverified statuses are flagged for the amber treatment', () => {
    expect(isUnverifiedStatus('awaiting_payment')).toBe(true);
    expect(isUnverifiedStatus('payment_submitted')).toBe(true);
    expect(isUnverifiedStatus('confirmed')).toBe(false);
    expect(isUnverifiedStatus('placed')).toBe(false);
  });
});

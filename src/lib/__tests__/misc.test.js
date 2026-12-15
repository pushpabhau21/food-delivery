import { describe, it, expect } from 'vitest';
import { buildUpiLink, isUpiConfigured, UpiNotConfiguredError } from '../upi.js';
import { buildWhatsAppLink, buildOrderMessage, buildStatusMessage, normalizeWhatsAppNumber } from '../whatsapp.js';
import { validateName, validatePhone, validateAltPhone, validatePincode, validateVpa, validateCouponCode, validateHttpsUrl, validatePaymentUtr } from '../validators.js';
import { escapeCsvCell, toCsv } from '../csv.js';
import { generateOrderId, isValidOrderId } from '../orderId.js';
import { rupees, dateTime, timelineTime } from '../format.js';

describe('UPI link builder', () => {
  it('builds the canonical link with encoded params', () => {
    const link = buildUpiLink({
      vpa: 'merchant@okhdfcbank',
      payeeName: 'Daily Healthy Kitchen',
      amount: 960,
      orderId: 'DHK-A1B2C3',
    });
    expect(link).toBe(
      'upi://pay?pa=merchant%40okhdfcbank&pn=Daily+Healthy+Kitchen&am=960.00&cu=INR&tn=DHK-A1B2C3&tr=DHK-A1B2C3'
    );
  });

  it('refuses the placeholder VPA', () => {
    expect(() =>
      buildUpiLink({ vpa: 'YOUR_UPI_ID@bank', payeeName: 'X', amount: 100, orderId: 'DHK-A1B2C3' })
    ).toThrow(UpiNotConfiguredError);
    expect(() => buildUpiLink({ vpa: '', payeeName: 'X', amount: 100, orderId: 'DHK-A1B2C3' })).toThrow(
      'Payment is not configured yet. Please contact the restaurant.'
    );
  });

  it('refuses a malformed VPA', () => {
    expect(() => buildUpiLink({ vpa: 'nope', payeeName: 'X', amount: 1, orderId: 'DHK-A1B2C3' })).toThrow();
  });

  it('isUpiConfigured detects placeholders', () => {
    expect(isUpiConfigured('YOUR_UPI_ID@bank')).toBe(false);
    expect(isUpiConfigured('shop@upi')).toBe(true);
  });
});

describe('WhatsApp URL builder', () => {
  it('normalises Indian numbers', () => {
    expect(normalizeWhatsAppNumber('9876543210')).toBe('919876543210');
    expect(normalizeWhatsAppNumber('+91 98765-43210')).toBe('919876543210');
    expect(normalizeWhatsAppNumber('919876543210')).toBe('919876543210');
  });

  it('encodes the message', () => {
    const link = buildWhatsAppLink('9876543210', 'New order DHK-A1B2C3\nTotal: ₹488');
    expect(link.startsWith('https://wa.me/919876543210?text=')).toBe(true);
    expect(link).toContain(encodeURIComponent('New order DHK-A1B2C3\nTotal: ₹488'));
    expect(link).not.toContain('\n');
  });

  it('builds the new-order message', () => {
    const msg = buildOrderMessage({
      orderId: 'DHK-A1B2C3',
      status: 'payment_submitted',
      payment: { method: 'upi' },
      pricing: { total: 488 },
      customer: { name: 'Asha', phone: '9876543210', address: 'Camp Road', location: 'Malegaon', pincode: '423105' },
      items: [{ name: 'ABC Juice', qty: 3, price: 150 }],
    });
    expect(msg).toContain('New order DHK-A1B2C3');
    expect(msg).toContain('Name: Asha  Phone: 9876543210');
    expect(msg).toContain('- ABC Juice × 3 = ₹450');
    expect(msg).toContain('Total: ₹488 (UPI, payment submitted)');
    expect(msg).toContain('Address: Camp Road, Malegaon, 423105');
  });

  it('builds status messages', () => {
    const msg = buildStatusMessage({ name: 'Asha', orderId: 'DHK-A1B2C3', status: 'confirmed', eta: '30–40 mins' });
    expect(msg).toBe('Hi Asha, your order DHK-A1B2C3 is confirmed. ETA 30–40 mins. – Daily Healthy Kitchen');
  });
});

describe('validators', () => {
  it('name', () => {
    expect(validateName('A')).not.toBeNull();
    expect(validateName('Asha')).toBeNull();
    expect(validateName('  Asha  ')).toBeNull();
    expect(validateName("O'Brien-D.")).toBeNull();
    expect(validateName('Rahul 2')).toBeNull();
  });
  it('phone', () => {
    expect(validatePhone('9876543210')).toBeNull();
    expect(validatePhone('98765 43210')).toBeNull();
    expect(validatePhone('1234567890')).not.toBeNull();
    expect(validatePhone('987654321')).not.toBeNull();
  });
  it('alt phone (optional)', () => {
    // empty is valid and never blocks the form
    expect(validateAltPhone('', '9876543210')).toBeNull();
    expect(validateAltPhone(undefined, '9876543210')).toBeNull();
    expect(validateAltPhone(null, '9876543210')).toBeNull();
    // a filled value follows the same rule as validatePhone
    expect(validateAltPhone('9123456789', '9876543210')).toBeNull();
    expect(validateAltPhone('9123 456789', '9876543210')).toBeNull();
    expect(validateAltPhone('1234567890', '9876543210')).not.toBeNull();
    expect(validateAltPhone('912345', '9876543210')).not.toBeNull();
    // same as the main phone → its own clear error
    expect(validateAltPhone('9876543210', '9876543210')).toBe('Alternate number must be different from your phone number.');
    expect(validateAltPhone('98765 43210', '9876543210')).toBe('Alternate number must be different from your phone number.');
  });
  it('pincode', () => {
    expect(validatePincode('423105')).toBeNull();
    expect(validatePincode('42310')).not.toBeNull();
  });
  it('VPA', () => {
    expect(validateVpa('name@okaxis')).toBeNull();
    expect(validateVpa('name@')).not.toBeNull();
    expect(validateVpa('YOUR_UPI_ID@bank')).toBeNull(); // placeholder allowed until replaced
  });
  it('coupon code', () => {
    expect(validateCouponCode('dhk10')).toBeNull();
    expect(validateCouponCode('a b')).not.toBeNull();
  });
  it('payment UTR (Fix 2: optional, exactly 12 digits when entered)', () => {
    expect(validatePaymentUtr('')).toBeNull();
    expect(validatePaymentUtr('415212345678')).toBeNull();
    expect(validatePaymentUtr('12345')).not.toBeNull(); // too short
    expect(validatePaymentUtr('4152123456789')).not.toBeNull(); // too long
    expect(validatePaymentUtr('41521234567A')).not.toBeNull(); // letters not allowed
    expect(validatePaymentUtr('4152 1234 5678')).not.toBeNull(); // spaces not allowed
  });
  it('https URL', () => {
    expect(validateHttpsUrl('https://example.com/a.jpg')).toBeNull();
    expect(validateHttpsUrl('')).toBeNull();
    expect(validateHttpsUrl('http://example.com/a.jpg')).not.toBeNull();
    expect(validateHttpsUrl('javascript:alert(1)')).not.toBeNull();
    expect(validateHttpsUrl('not a url')).not.toBeNull();
  });
});

describe('CSV escaping', () => {
  it('quotes commas, quotes and newlines', () => {
    expect(escapeCsvCell('plain')).toBe('plain');
    expect(escapeCsvCell('a,b')).toBe('"a,b"');
    expect(escapeCsvCell('say "hi"')).toBe('"say ""hi"""');
    expect(escapeCsvCell('line1\nline2')).toBe('"line1\nline2"');
  });
  it('neutralises formula injection', () => {
    expect(escapeCsvCell('=SUM(A1)')).toBe("'=SUM(A1)");
    expect(escapeCsvCell('+91 98765')).toBe("'+91 98765");
    expect(escapeCsvCell('-5')).toBe("'-5");
    expect(escapeCsvCell('@import')).toBe("'@import");
    expect(escapeCsvCell('\tcmd')).toBe("'\tcmd");
  });
  it('builds a full CSV', () => {
    const csv = toCsv([
      ['id', 'total'],
      ['DHK-A1B2C3', 488],
    ]);
    expect(csv).toBe('id,total\r\nDHK-A1B2C3,488');
  });
});

describe('order id generator', () => {
  it('matches the DHK-XXXXXX format with the safe charset', () => {
    for (let i = 0; i < 200; i++) {
      const id = generateOrderId();
      expect(isValidOrderId(id)).toBe(true);
      expect(id).toHaveLength(10);
      expect(id.startsWith('DHK-')).toBe(true);
      expect(id.slice(4)).not.toMatch(/[OI01]/);
    }
  });
});

describe('format', () => {
  it('rupees uses Indian grouping, no decimals', () => {
    expect(rupees(1448)).toBe('₹1,448');
    expect(rupees(960)).toBe('₹960');
    expect(rupees(488)).toBe('₹488');
  });
  // Date formatting runs in the device timezone, so build the Date from
  // local components to keep the test deterministic on any CI machine.
  it('timeline time is padded 12-hour lowercase', () => {
    const d = new Date(2026, 5, 15, 20, 25, 9);
    expect(timelineTime(d)).toBe('08:25 pm');
  });
  it('dateTime is day/month/year with lowercase am/pm', () => {
    const d = new Date(2026, 5, 15, 20, 25, 9);
    expect(dateTime(d)).toMatch(/^15\/6\/2026, 8:25:09 pm$/);
  });
});

import { describe, it, expect } from 'vitest';
import { pickDefaultAddress, sameAddress, dedupeAddresses, formatAddress } from '../addresses.js';

// Fix 3: the checkout auto-selects the most recently used saved address.
describe('pickDefaultAddress', () => {
  it('returns null when there are no saved addresses', () => {
    expect(pickDefaultAddress([])).toBeNull();
    expect(pickDefaultAddress(null)).toBeNull();
    expect(pickDefaultAddress(undefined)).toBeNull();
  });

  it('picks the address with the newest lastUsedAt', () => {
    const older = { id: 'a', lastUsedAt: new Date('2026-01-01'), createdAt: new Date('2025-01-01') };
    const newer = { id: 'b', lastUsedAt: new Date('2026-06-01'), createdAt: new Date('2025-01-01') };
    expect(pickDefaultAddress([older, newer])).toBe(newer);
    expect(pickDefaultAddress([newer, older])).toBe(newer);
  });

  it('falls back to createdAt when lastUsedAt is missing (old addresses)', () => {
    const old1 = { id: 'a', createdAt: new Date('2025-01-01') };
    const old2 = { id: 'b', createdAt: new Date('2025-06-01') };
    expect(pickDefaultAddress([old1, old2])).toBe(old2);
  });

  it('a lastUsedAt always beats a newer createdAt', () => {
    const used = { id: 'a', lastUsedAt: new Date('2026-06-01'), createdAt: new Date('2025-01-01') };
    const created = { id: 'b', createdAt: new Date('2026-05-01') };
    expect(pickDefaultAddress([created, used])).toBe(used);
  });

  it('handles Firestore Timestamp-like values', () => {
    const ts = (iso) => ({ toDate: () => new Date(iso) });
    const a = { id: 'a', lastUsedAt: ts('2026-01-01') };
    const b = { id: 'b', lastUsedAt: ts('2026-07-01') };
    expect(pickDefaultAddress([a, b])).toBe(b);
  });
});

describe('sameAddress (dedupe)', () => {
  const base = { phone: '9876543210', pincode: '423105', address: 'Camp Road, above SKY Bakery' };

  it('matches identical phone + pincode + address', () => {
    expect(sameAddress(base, { ...base })).toBe(true);
  });

  it('is case- and whitespace-insensitive on the address text', () => {
    expect(sameAddress(base, { ...base, address: '  camp road, above sky bakery  ' })).toBe(true);
  });

  it('compares phones by their last 10 digits', () => {
    expect(sameAddress(base, { ...base, phone: '+91 98765 43210' })).toBe(true);
  });

  it('differs when any of phone, pincode or address differs', () => {
    expect(sameAddress(base, { ...base, phone: '9876543211' })).toBe(false);
    expect(sameAddress(base, { ...base, pincode: '423106' })).toBe(false);
    expect(sameAddress(base, { ...base, address: 'Station Road, near the bus stand' })).toBe(false);
  });
});

describe('dedupeAddresses (display only)', () => {
  const a = { id: 'a', phone: '9876543210', pincode: '423105', address: 'Camp Road, above SKY Bakery', createdAt: new Date('2025-01-01') };
  const aCopy = { id: 'a2', phone: '98765 43210', pincode: '423105', address: 'camp road, above sky bakery', createdAt: new Date('2026-02-01') };
  const b = { id: 'b', phone: '9876543210', pincode: '423106', address: 'Station Road', createdAt: new Date('2026-03-01') };

  it('shows the same phone + pincode + address only once', () => {
    const out = dedupeAddresses([a, aCopy, b]);
    expect(out).toHaveLength(2);
    expect(out.map((x) => x.id)).toEqual(['b', 'a2']); // newest first, newest duplicate kept
  });

  it('returns an empty list for bad input', () => {
    expect(dedupeAddresses(null)).toEqual([]);
    expect(dedupeAddresses([])).toEqual([]);
  });

  it('never mutates the input array', () => {
    const input = [a, aCopy];
    dedupeAddresses(input);
    expect(input).toHaveLength(2);
  });
});

describe('formatAddress', () => {
  it('joins the non-empty parts', () => {
    expect(formatAddress({ address: 'Camp Road', landmark: 'SKY Bakery', location: 'Malegaon', pincode: '423105' }))
      .toBe('Camp Road, SKY Bakery, Malegaon, 423105');
  });

  it('skips empty parts and null input', () => {
    expect(formatAddress({ address: 'Camp Road', pincode: '423105' })).toBe('Camp Road, 423105');
    expect(formatAddress(null)).toBe('');
  });
});

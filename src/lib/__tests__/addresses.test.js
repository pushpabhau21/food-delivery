import { describe, it, expect } from 'vitest';
import { pickDefaultAddress, formatAddress } from '../addresses.js';

// Each customer keeps ONE saved address; the checkout auto-selects the one
// used last so a returning customer never retypes phone / address / pincode.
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

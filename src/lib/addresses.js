// Saved-address helpers (pure — no firebase imports, unit-tested).
// Each customer keeps ONE saved address (the one used last): the checkout
// auto-selects it so a returning customer never retypes phone / address /
// pincode, and the order flow overwrites that single document in place.

/** Timestamp (ms) of an address: lastUsedAt wins, createdAt is the fallback. */
function addressTime(a) {
  const t = a?.lastUsedAt ?? a?.createdAt;
  if (!t) return 0;
  if (typeof t.toDate === 'function') return t.toDate().getTime();
  if (t instanceof Date) return t.getTime();
  if (typeof t === 'number') return t;
  return 0;
}

/**
 * Pick the address to auto-select at checkout: the most recently used one
 * (highest lastUsedAt, falling back to createdAt). Returns null when there
 * are no saved addresses.
 */
export function pickDefaultAddress(addresses) {
  if (!Array.isArray(addresses) || addresses.length === 0) return null;
  return [...addresses].sort((x, y) => addressTime(y) - addressTime(x))[0];
}

/** One-line summary used in the "Delivering to" preview and the account card. */
export function formatAddress(a) {
  if (!a) return '';
  return [a.address, a.landmark, a.location, a.pincode].filter(Boolean).join(', ');
}

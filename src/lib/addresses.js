// Saved-address helpers (pure — no firebase imports, unit-tested).
// The checkout auto-selects the most recently used saved address so a
// returning customer never retypes phone / address / pincode.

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

/**
 * Two addresses are "the same" when phone, pincode and address text match
 * (phone compared by its last 10 digits; text trimmed + case-insensitive).
 * Used to avoid creating duplicates on every order.
 */
export function sameAddress(a, b) {
  const digits = (v) => String(v || '').replace(/\D/g, '').slice(-10);
  const text = (v) => String(v || '').trim().toLowerCase();
  return (
    digits(a?.phone) === digits(b?.phone) &&
    text(a?.pincode) === text(b?.pincode) &&
    text(a?.address) === text(b?.address)
  );
}

/**
 * De-duplicate saved addresses for DISPLAY: the same phone + pincode + address
 * text (see sameAddress) appears only once. The most recently used copy wins,
 * and nothing is ever deleted from the database.
 */
export function dedupeAddresses(addresses) {
  if (!Array.isArray(addresses)) return [];
  const kept = [];
  for (const address of [...addresses].sort((x, y) => addressTime(y) - addressTime(x))) {
    if (!kept.some((k) => sameAddress(k, address))) kept.push(address);
  }
  return kept;
}

/** One-line summary used in the "Change address" picker and the summary row. */
export function formatAddress(a) {
  if (!a) return '';
  return [a.address, a.landmark, a.location, a.pincode].filter(Boolean).join(', ');
}

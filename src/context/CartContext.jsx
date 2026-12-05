// CartContext — cart lives in localStorage (no server reads) and is joined
// with the live menu for prices. Item count = total quantity; amount = item
// total before charges (section 4.2).

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { LS_KEYS } from '../config/constants.js';
import { useMenu } from './MenuContext.jsx';

const CartContext = createContext(null);

function loadStored() {
  try {
    const raw = localStorage.getItem(LS_KEYS.cart);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((l) => l && typeof l.itemId === 'string')
      .map((l) => ({ itemId: l.itemId, qty: Math.max(0, Math.min(50, Number(l.qty) || 0)) }))
      .filter((l) => l.qty > 0);
  } catch {
    return [];
  }
}

function persist(lines) {
  try {
    localStorage.setItem(LS_KEYS.cart, JSON.stringify(lines));
  } catch {
    /* private mode / quota — cart still works for this session */
  }
}

export function CartProvider({ children }) {
  const { itemById } = useMenu();
  const [lines, setLines] = useState(loadStored);

  useEffect(() => {
    persist(lines);
  }, [lines]);

  const add = useCallback((itemId, qty = 1) => {
    setLines((prev) => {
      const found = prev.find((l) => l.itemId === itemId);
      if (found) {
        return prev.map((l) => (l.itemId === itemId ? { ...l, qty: Math.min(50, l.qty + qty) } : l));
      }
      return [...prev, { itemId, qty: Math.min(50, qty) }];
    });
  }, []);

  // Setting qty to 0 removes the item (stepper minimum is 0).
  const setQty = useCallback((itemId, qty) => {
    const q = Math.max(0, Math.min(50, Number(qty) || 0));
    setLines((prev) => {
      if (q === 0) return prev.filter((l) => l.itemId !== itemId);
      const found = prev.find((l) => l.itemId === itemId);
      if (found) return prev.map((l) => (l.itemId === itemId ? { ...l, qty: q } : l));
      return [...prev, { itemId, qty: q }];
    });
  }, []);

  const remove = useCallback((itemId) => {
    setLines((prev) => prev.filter((l) => l.itemId !== itemId));
  }, []);

  const clear = useCallback(() => setLines([]), []);

  const qtyOf = useCallback((itemId) => lines.find((l) => l.itemId === itemId)?.qty || 0, [lines]);

  // Resolved cart: joins stored lines with the LIVE menu so prices are current.
  const resolved = useMemo(() => {
    const out = [];
    for (const line of lines) {
      const item = itemById.get(line.itemId);
      if (!item) continue; // item deleted from menu → drop silently
      out.push({ item, qty: line.qty, lineTotal: item.price * line.qty });
    }
    return out;
  }, [lines, itemById]);

  const count = resolved.reduce((n, l) => n + l.qty, 0);
  const itemTotal = resolved.reduce((n, l) => n + l.lineTotal, 0);
  const hasUnavailable = resolved.some((l) => l.item.available === false);

  const value = useMemo(
    () => ({ lines, resolved, count, itemTotal, hasUnavailable, add, setQty, remove, clear, qtyOf }),
    [lines, resolved, count, itemTotal, hasUnavailable, add, setQty, remove, clear, qtyOf]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside <CartProvider>');
  return ctx;
}

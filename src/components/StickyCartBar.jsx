// StickyCartBar — deep-green bar above the bottom nav while the cart has
// items: "N ITEMS / ₹total" on the left, "VIEW CART →" on the right (4.2).

import { useLocation, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext.jsx';
import { rupees, itemsLabel } from '../lib/format.js';

export default function StickyCartBar() {
  const { count, itemTotal } = useCart();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  // Hidden on the cart page itself — the sticky "PROCEED TO PAY" bar lives
  // at the same spot there and the two must never overlap.
  if (count === 0 || pathname === '/cart') return null;

  return (
    <div
      className="fixed inset-x-0 z-40 px-3 pointer-events-none"
      style={{ bottom: 'calc(56px + env(safe-area-inset-bottom) + 10px)' }}
    >
      <div className="mx-auto max-w-narrow pointer-events-auto">
        <button
          type="button"
          onClick={() => navigate('/cart')}
          className="w-full bg-deep text-white rounded-2xl shadow-bar px-5 py-3 flex items-center justify-between gap-4 active:scale-[0.99] transition-transform"
          aria-label={`View cart, ${itemsLabel(count)}, ${rupees(itemTotal)}`}
        >
          <span className="text-left">
            <span className="block text-[11px] font-bold tracking-widest text-mint/80 uppercase">
              {itemsLabel(count)}
            </span>
            <span className="block font-display font-extrabold text-2xl leading-tight">{rupees(itemTotal)}</span>
          </span>
          <span className="bg-white text-deep font-extrabold text-sm rounded-full px-5 py-2.5 whitespace-nowrap">
            VIEW CART →
          </span>
        </button>
      </div>
    </div>
  );
}

// ItemRow — one numbered row inside a category card (section 4.3.8):
// mint number circle, UPPERCASE name, bold price, "ADD NOW" / "BUY NOW".
// After adding, "ADD NOW" becomes the green stepper pill.

import { useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext.jsx';
import { rupees } from '../lib/format.js';
import StepperButton from './StepperButton.jsx';
import VegMark from './VegMark.jsx';
import { IconLeaf } from './icons.jsx';

export default function ItemRow({ item, index }) {
  const { qtyOf, add, setQty } = useCart();
  const navigate = useNavigate();
  const qty = qtyOf(item.id);
  const unavailable = item.available === false;

  function buyNow() {
    if (qty === 0) add(item.id, 1);
    navigate('/cart');
  }

  return (
    <li className="flex items-center gap-3 px-4 py-3.5 border-t border-hairline first:border-t-0">
      <span className="w-7 h-7 rounded-full bg-mint text-primary text-xs font-extrabold grid place-items-center shrink-0">
        {index}
      </span>

      <div className="min-w-0 flex-1">
        <p className="font-bold text-[15px] uppercase tracking-wide text-ink leading-snug break-words">
          {item.name}
          {item.jain && (
            <span className="inline-flex items-center gap-1 ml-1.5 text-primary align-middle" title="Jain option available">
              <IconLeaf className="w-3.5 h-3.5" />
              <span className="sr-only">(Jain)</span>
            </span>
          )}
        </p>
        <p className="font-display font-extrabold text-base text-ink mt-0.5">{rupees(item.price)}</p>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {unavailable ? (
          <span className="rounded-full bg-hairline text-muted text-[11px] font-extrabold uppercase tracking-wide px-3.5 py-2">
            Unavailable
          </span>
        ) : qty > 0 ? (
          <>
            <StepperButton qty={qty} onChange={(n) => setQty(item.id, n)} label={`${item.name} quantity`} />
            <button
              type="button"
              onClick={buyNow}
              className="rounded-full bg-primary text-white font-extrabold text-xs uppercase tracking-wide px-4 py-2.5 min-h-[44px] hover:bg-deep transition-colors"
            >
              Buy Now
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => add(item.id, 1)}
              className="rounded-full bg-white border-2 border-primary text-primary font-extrabold text-xs uppercase tracking-wide px-4 py-2 min-h-[44px] hover:bg-mint transition-colors"
            >
              Add Now
            </button>
            <button
              type="button"
              onClick={buyNow}
              className="rounded-full bg-primary text-white font-extrabold text-xs uppercase tracking-wide px-4 py-2 min-h-[44px] hover:bg-deep transition-colors"
            >
              Buy Now
            </button>
          </>
        )}
      </div>
    </li>
  );
}

// BestSellerCard — ~215px horizontal-scroll card (section 4.3.7):
// photo, veg mark + gold "★ BESTSELLER", UPPERCASE name, category, price,
// ADD / BUY buttons.

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext.jsx';
import { rupees } from '../lib/format.js';
import { resolveItemImage } from '../services/imageService.js';
import StepperButton from './StepperButton.jsx';
import VegMark from './VegMark.jsx';

export default function BestSellerCard({ item, category }) {
  const { qtyOf, add, setQty } = useCart();
  const navigate = useNavigate();
  const qty = qtyOf(item.id);
  const [imgFailed, setImgFailed] = useState(false);
  const src = imgFailed ? '/images/placeholder.jpg' : resolveItemImage(item, category);

  function buyNow() {
    if (qty === 0) add(item.id, 1);
    navigate('/cart');
  }

  return (
    <article className="w-[240px] shrink-0 bg-white rounded-[24px] shadow-card overflow-hidden flex flex-col">
      <img
        src={src}
        alt={item.name}
        width={240}
        height={160}
        loading="lazy"
        decoding="async"
        onError={() => setImgFailed(true)}
        className="w-full h-[160px] object-cover"
      />
      <div className="p-3.5 flex flex-col gap-2 flex-1">
        <div className="flex items-center gap-2">
          <VegMark />
          <span className="text-gold text-[13px] font-extrabold tracking-wide">★ BESTSELLER</span>
        </div>
        <h3 className="font-semibold text-[22px] uppercase text-ink truncate leading-tight" title={item.name}>
          {item.name}
        </h3>
        <p className="text-muted text-xs -mt-1">{category?.name || ''}</p>
        <p className="font-display font-extrabold text-lg text-ink">{rupees(item.price)}</p>
        <div className="mt-auto flex items-center gap-2">
          {qty > 0 ? (
            <StepperButton qty={qty} onChange={(n) => setQty(item.id, n)} size="sm" label={`${item.name} quantity`} />
          ) : (
            <button
              type="button"
              onClick={() => add(item.id, 1)}
              className="flex-1 rounded-[12px] bg-white border-[1.5px] border-primary text-primary font-extrabold text-sm uppercase h-10 hover:bg-mint transition-colors"
            >
              Add
            </button>
          )}
          <button
            type="button"
            onClick={buyNow}
            className="flex-1 rounded-[12px] bg-primary text-white font-extrabold text-sm uppercase h-10 hover:bg-deep transition-colors"
          >
            Buy
          </button>
        </div>
      </div>
    </article>
  );
}

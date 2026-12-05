// Header — sticky top bar: logo + two-line title, search and cart buttons.

import { Link, useNavigate } from 'react-router-dom';
import Logo from './Logo.jsx';
import { IconSearch, IconCart } from './icons.jsx';
import { useCart } from '../context/CartContext.jsx';

export default function Header({ onSearchClick }) {
  const { count } = useCart();
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-40 bg-cream/95 backdrop-blur border-b border-hairline">
      <div className="mx-auto max-w-home px-4 h-16 flex items-center justify-between gap-3">
        <Link to="/" className="flex items-center gap-2.5 min-w-0" aria-label="Daily Healthy Kitchen home">
          <Logo size={40} />
          <span className="font-display font-extrabold leading-[1.05] text-[15px] text-deep uppercase tracking-wide">
            Daily Healthy
            <br />
            Kitchen
          </span>
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Search menu"
            onClick={() => {
              if (onSearchClick) onSearchClick();
              else navigate('/?focus=1');
            }}
            className="w-11 h-11 rounded-2xl bg-white border border-hairline text-deep grid place-items-center shadow-card hover:bg-mint transition-colors"
          >
            <IconSearch />
          </button>
          <button
            type="button"
            aria-label={count > 0 ? `Cart, ${count} items` : 'Cart'}
            onClick={() => navigate('/cart')}
            className="relative w-11 h-11 rounded-2xl bg-deep text-white grid place-items-center shadow-card hover:bg-primary transition-colors"
          >
            <IconCart />
            {count > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-gold text-deep text-[11px] font-extrabold grid place-items-center border-2 border-cream">
                {count}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}

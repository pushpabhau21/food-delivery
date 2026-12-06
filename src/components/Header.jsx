// Header — sticky cream bar (~80px): round logo + two-line wordmark,
// white search button, deep-green bag/cart button with gold count badge.
// Signed-out visitors also get a compact green "Login" pill (Part C).

import { Link, useNavigate, useLocation } from 'react-router-dom';
import Logo from './Logo.jsx';
import { IconSearch, IconBag } from './icons.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useAuth } from '../auth/AuthProvider.jsx';

export default function Header({ onSearchClick }) {
  const { count } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <header className="sticky top-0 z-40 bg-cream border-b border-hairline">
      <div className="mx-auto max-w-home px-4 h-20 flex items-center justify-between gap-3">
        <Link to="/" className="flex items-center gap-2 sm:gap-3 min-w-0" aria-label="Daily Healthy Kitchen home">
          <Logo size={50} />
          <span className="leading-[1.1] min-w-0">
            <span className="block font-display font-extrabold text-[15px] sm:text-[18px] text-deep truncate">Daily Healthy</span>
            <span className="block text-[12px] sm:text-[13px] font-semibold text-primary">Kitchen</span>
          </span>
        </Link>

        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {!user && (
            <button
              type="button"
              onClick={() => navigate('/login', { state: { from: location } })}
              className="h-[44px] sm:h-[50px] rounded-[14px] bg-primary text-white font-extrabold text-[13px] sm:text-sm px-3 sm:px-4 hover:bg-deep transition-colors"
            >
              Login
            </button>
          )}
          <button
            type="button"
            aria-label="Search menu"
            onClick={() => {
              if (onSearchClick) onSearchClick();
              else navigate('/?focus=1');
            }}
            className="w-11 h-11 sm:w-[50px] sm:h-[50px] rounded-[14px] bg-white text-deep grid place-items-center shadow-card hover:bg-mint transition-colors"
          >
            <IconSearch />
          </button>
          <button
            type="button"
            aria-label={count > 0 ? `Cart, ${count} items` : 'Cart'}
            onClick={() => navigate('/cart')}
            className="relative w-11 h-11 sm:w-[50px] sm:h-[50px] rounded-[14px] bg-deep text-white grid place-items-center shadow-card hover:bg-primary transition-colors"
          >
            <IconBag />
            {count > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[22px] h-[22px] px-1 rounded-full bg-gold text-white text-[11px] font-extrabold grid place-items-center border-2 border-cream">
                {count}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}

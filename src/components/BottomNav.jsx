// BottomNav — fixed full-width white bar (~86px): HOME, ORDERS, ACCOUNT.
// Active tab gets a mint rounded rectangle behind icon + label.
// For guests, ORDERS/ACCOUNT stay visible but lead to /login (Part C).

import { NavLink, useLocation } from 'react-router-dom';
import { IconHome, IconReceipt, IconUser } from './icons.jsx';
import { useAuth } from '../auth/AuthProvider.jsx';

const TABS = [
  { to: '/', label: 'HOME', Icon: IconHome, end: true },
  { to: '/orders', label: 'ORDERS', Icon: IconReceipt, end: false },
  { to: '/account', label: 'ACCOUNT', Icon: IconUser, end: false },
];

export default function BottomNav() {
  const { user } = useAuth();
  const location = useLocation();

  return (
    <nav
      aria-label="Primary"
      className="fixed bottom-0 inset-x-0 z-40 bg-white border-t border-hairline"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="mx-auto max-w-home grid grid-cols-3 h-[86px]">
        {TABS.map(({ to, label, Icon, end }) => {
          const guestLocked = !user && to !== '/';
          return (
            <NavLink
              key={to}
              to={guestLocked ? '/login' : to}
              state={guestLocked ? { from: location } : undefined}
              end={end}
              className={({ isActive }) =>
                `flex items-center justify-center ${isActive && !guestLocked ? 'text-primary' : 'text-muted'}`
              }
            >
              {({ isActive }) => (
                <span
                  className={`w-[100px] max-w-full h-[66px] rounded-[18px] flex flex-col items-center justify-center gap-1 transition-colors ${
                    isActive && !guestLocked ? 'bg-mint text-primary' : ''
                  }`}
                >
                  <Icon className="w-[22px] h-[22px]" />
                  <span className="text-[12px] font-semibold tracking-wide">{label}</span>
                </span>
              )}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}

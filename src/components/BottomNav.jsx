// BottomNav — fixed full-width navigation: HOME, ORDERS, ACCOUNT.
// Active tab gets a mint pill background and green text (section 4.2).

import { NavLink } from 'react-router-dom';
import { IconHome, IconReceipt, IconUser } from './icons.jsx';

const TABS = [
  { to: '/', label: 'HOME', Icon: IconHome, end: true },
  { to: '/orders', label: 'ORDERS', Icon: IconReceipt, end: false },
  { to: '/account', label: 'ACCOUNT', Icon: IconUser, end: false },
];

export default function BottomNav() {
  return (
    <nav
      aria-label="Primary"
      className="fixed bottom-0 inset-x-0 z-40 bg-white border-t border-hairline shadow-bar"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="mx-auto max-w-home grid grid-cols-3">
        {TABS.map(({ to, label, Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `min-h-[56px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold tracking-wider py-2 ${
                isActive ? 'text-primary' : 'text-muted'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={`w-11 h-7 rounded-full grid place-items-center transition-colors ${
                    isActive ? 'bg-mint' : ''
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </span>
                <span>{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}

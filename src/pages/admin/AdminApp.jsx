// AdminApp — the lazy-loaded admin area (`/admin/*`).
// Own layout (left sidebar → top menu on mobile), own auth guard.
// Customers never download this chunk (React.lazy in App.jsx).

import { Suspense, lazy, useEffect, useState } from 'react';
import { NavLink, Navigate, Outlet, Route, Routes, useNavigate } from 'react-router-dom';
import { AdminProvider, useAdmin } from '../../admin/AdminGuard.jsx';
import Logo from '../../components/Logo.jsx';
import ErrorBoundary from '../../components/ErrorBoundary.jsx';
import { Spinner } from '../../components/Loading.jsx';
import {
  IconHome,
  IconReceipt,
  IconMenu as IconHamburger,
  IconBox,
  IconUser,
  IconClock,
  IconFilter,
  IconPencil,
  IconClose,
} from '../../components/icons.jsx';
import { subscribeAdminOrders } from '../../services/orderService.js';

// Route-level code splitting (section 11).
const AdminLogin = lazy(() => import('./AdminLogin.jsx'));
const Dashboard = lazy(() => import('./Dashboard.jsx'));
const Orders = lazy(() => import('./Orders.jsx'));
const OrderDetail = lazy(() => import('./OrderDetail.jsx'));
const MenuManager = lazy(() => import('./MenuManager.jsx'));
const Coupons = lazy(() => import('./Coupons.jsx'));
const Customers = lazy(() => import('./Customers.jsx'));
const Reports = lazy(() => import('./Reports.jsx'));
const Settings = lazy(() => import('./Settings.jsx'));
const Team = lazy(() => import('./Team.jsx'));

const NAV = [
  { to: '/admin/dashboard', label: 'Dashboard', Icon: IconHome, show: () => true },
  { to: '/admin/orders', label: 'Orders', Icon: IconReceipt, show: () => true, badge: true },
  { to: '/admin/menu', label: 'Menu', Icon: IconHamburger, show: (a) => a.role === 'owner' },
  { to: '/admin/coupons', label: 'Coupons', Icon: IconFilter, show: (a) => a.role === 'owner' },
  { to: '/admin/customers', label: 'Customers', Icon: IconUser, show: () => true },
  { to: '/admin/reports', label: 'Reports', Icon: IconBox, show: () => true },
  { to: '/admin/settings', label: 'Settings', Icon: IconClock, show: (a) => a.role === 'owner' },
  { to: '/admin/team', label: 'Team', Icon: IconPencil, show: (a) => a.role === 'owner' },
];

export default function AdminApp() {
  return (
    <AdminProvider>
      <AdminRoutes />
    </AdminProvider>
  );
}

function AdminRoutes() {
  const { admin, loading } = useAdmin();

  if (loading) {
    return (
      <div className="min-h-screen bg-cream grid place-items-center">
        <Spinner label="Checking access…" />
      </div>
    );
  }

  // While checking, show nothing extra (the spinner above covers it).
  return (
    <Routes>
      <Route
        path="login"
        element={
          admin ? (
            <Navigate to="/admin/dashboard" replace />
          ) : (
            <Suspense fallback={<Spinner />}>
              <AdminLogin />
            </Suspense>
          )
        }
      />

      {admin ? (
        <Route element={<AdminShell />}>
          <Route path="dashboard" element={<Suspense fallback={<Spinner />}><Dashboard /></Suspense>} />
          <Route path="orders" element={<Suspense fallback={<Spinner />}><Orders /></Suspense>} />
          <Route path="orders/:orderId" element={<Suspense fallback={<Spinner />}><OrderDetail /></Suspense>} />
          <Route
            path="menu"
            element={admin.role === 'owner' ? <Suspense fallback={<Spinner />}><MenuManager /></Suspense> : <Navigate to="/admin/dashboard" replace />}
          />
          <Route
            path="coupons"
            element={admin.role === 'owner' ? <Suspense fallback={<Spinner />}><Coupons /></Suspense> : <Navigate to="/admin/dashboard" replace />}
          />
          <Route path="customers" element={<Suspense fallback={<Spinner />}><Customers /></Suspense>} />
          <Route path="reports" element={<Suspense fallback={<Spinner />}><Reports /></Suspense>} />
          <Route
            path="settings"
            element={admin.role === 'owner' ? <Suspense fallback={<Spinner />}><Settings /></Suspense> : <Navigate to="/admin/dashboard" replace />}
          />
          <Route
            path="team"
            element={admin.role === 'owner' ? <Suspense fallback={<Spinner />}><Team /></Suspense> : <Navigate to="/admin/dashboard" replace />}
          />
          <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
        </Route>
      ) : (
        <Route path="*" element={<Navigate to="/admin/login" replace />} />
      )}
    </Routes>
  );
}

// Sidebar layout (renders <Outlet /> for the active admin page).
function AdminShell() {
  const { admin, signOut } = useAdmin();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [pending, setPending] = useState(0);

  // Live pending count for the Orders badge (needs-action tab).
  useEffect(() => {
    return subscribeAdminOrders(
      'needs',
      ({ orders }) => setPending(orders.length),
      () => setPending(0),
      100
    );
  }, []);

  // Admin pages are noindex (section 7.1) — set the meta while mounted.
  useEffect(() => {
    let meta = document.querySelector('meta[name="robots"]');
    const created = !meta;
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'robots');
      document.head.appendChild(meta);
    }
    const previous = meta.getAttribute('content');
    meta.setAttribute('content', 'noindex, nofollow');
    return () => {
      if (created) meta.remove();
      else if (previous != null) meta.setAttribute('content', previous);
    };
  }, []);

  const items = NAV.filter((n) => n.show(admin));

  return (
    <div className="min-h-screen bg-cream lg:flex">
      {/* Mobile top bar */}
      <header className="lg:hidden sticky top-0 z-40 bg-deep text-white px-4 h-14 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Logo size={34} />
          <span className="font-display font-extrabold text-sm uppercase tracking-wide">DHK Admin</span>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label="Toggle menu"
          aria-expanded={mobileOpen}
          className="w-11 h-11 rounded-xl bg-white/15 grid place-items-center"
        >
          {mobileOpen ? <IconClose /> : <IconHamburger />}
        </button>
      </header>

      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-30 bg-black/40" onClick={() => setMobileOpen(false)} aria-hidden="true" />
      )}

      {/* Sidebar (desktop) / drawer (mobile) */}
      <aside
        className={`${
          mobileOpen ? 'fixed inset-y-0 left-0 z-40 w-64 flex' : 'hidden'
        } lg:flex lg:sticky lg:top-0 lg:h-screen lg:w-60 bg-deep text-white flex-col shrink-0`}
      >
        <div className="hidden lg:flex items-center gap-2.5 px-5 h-16 border-b border-white/10 shrink-0">
          <Logo size={36} />
          <span className="font-display font-extrabold text-sm uppercase tracking-wide">DHK Admin</span>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Admin">
          {items.map(({ to, label, Icon, badge }) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 min-h-[46px] rounded-xl text-sm font-bold transition-colors ${
                  isActive ? 'bg-mint text-deep' : 'text-white/80 hover:bg-white/10'
                }`
              }
            >
              <Icon className="w-5 h-5" />
              <span className="flex-1">{label}</span>
              {badge && pending > 0 && (
                <span className="min-w-[22px] h-[22px] px-1 rounded-full bg-red-500 text-white text-[11px] font-extrabold grid place-items-center">
                  {pending}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="px-4 py-4 border-t border-white/10 shrink-0">
          <p className="text-white/60 text-[11px] font-bold uppercase tracking-wide truncate">
            {admin?.name || admin?.email}
          </p>
          <p className="text-white/40 text-[11px] capitalize mb-2">{admin?.role}</p>
          <button
            type="button"
            onClick={async () => {
              await signOut();
              navigate('/admin/login', { replace: true });
            }}
            className="w-full rounded-full bg-white/15 hover:bg-white/25 text-white font-extrabold text-xs uppercase tracking-wide min-h-[42px] transition-colors"
          >
            Sign out
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-6 pb-16">
        <ErrorBoundary>
          <Outlet />
        </ErrorBoundary>
      </main>
    </div>
  );
}

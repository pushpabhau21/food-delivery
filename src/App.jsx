// App — routes for the customer app + the lazy-loaded admin area.
// The admin chunk is split with React.lazy so customers never download it.

import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './auth/AuthProvider.jsx';
import CustomerLayout from './components/CustomerLayout.jsx';
import { Spinner } from './components/Loading.jsx';
import { isFirebaseConfigured } from './firebase.js';

import Login from './pages/customer/Login.jsx';
import Home from './pages/customer/Home.jsx';
import CartPage from './pages/customer/Cart.jsx';
import Pay from './pages/customer/Pay.jsx';
import OrderDone from './pages/customer/OrderDone.jsx';
import Orders from './pages/customer/Orders.jsx';
import OrderDetail from './pages/customer/OrderDetail.jsx';
import Account from './pages/customer/Account.jsx';
import Privacy from './pages/customer/Privacy.jsx';

const AdminApp = lazy(() => import('./pages/admin/AdminApp.jsx'));

// Customer routes need a signed-in user WITH a profile; otherwise → /login.
function RequireCustomer({ children }) {
  const { user, profile, profileLoaded, authReady } = useAuth();
  const location = useLocation();
  if (!authReady) return <Spinner label="Getting things ready…" />;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  // Profile snapshot arrives just after auth — wait instead of bouncing a
  // refreshing user through /login (which then redirects home).
  if (!profileLoaded) return <Spinner label="Getting your profile…" />;
  if (!profile) return <Navigate to="/login" replace state={{ from: location }} />;
  return children;
}

// Login is only for people without a profile.
function LoginGate({ children }) {
  const { user, profile, profileLoaded, authReady } = useAuth();
  if (!authReady) return <Spinner label="Getting things ready…" />;
  if (user && profile) return <Navigate to="/" replace />;
  if (user && !profileLoaded) return <Spinner label="Getting things ready…" />;
  return children;
}

function ConfigNotice() {
  if (isFirebaseConfigured) return null;
  return (
    <div className="bg-amber-100 border-b border-amber-300 text-amber-900 text-center text-xs font-semibold px-4 py-2">
      Firebase is not configured — copy <code>.env.example</code> to <code>.env</code> and add your Firebase keys
      (see README). Showing sample data meanwhile.
    </div>
  );
}

export default function App() {
  return (
    <>
      <ConfigNotice />
      <Routes>
        {/* Admin area: own layout, lazy chunk */}
        <Route
          path="/admin/*"
          element={
            <Suspense fallback={<Spinner label="Loading admin…" />}>
              <AdminApp />
            </Suspense>
          }
        />

        <Route
          path="/login"
          element={
            <LoginGate>
              <Login />
            </LoginGate>
          }
        />

        <Route
          element={
            <RequireCustomer>
              <CustomerLayout />
            </RequireCustomer>
          }
        >
          <Route path="/" element={<Home />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/pay/:orderId" element={<Pay />} />
          <Route path="/order/:orderId/done" element={<OrderDone />} />
          <Route path="/orders" element={<Orders />} />
          <Route path="/orders/:orderId" element={<OrderDetail />} />
          <Route path="/account" element={<Account />} />
          <Route path="/privacy" element={<Privacy />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

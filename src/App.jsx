// App — routes for the customer app + the lazy-loaded admin area.
// The admin chunk is split with React.lazy so customers never download it.
//
// Part C routing: Home / Privacy / Cart are PUBLIC (guests can browse and
// use the cart). Pay, Order Done, Orders, Order Detail and Account are
// PROTECTED — they need a signed-in, email-verified customer with a profile;
// everyone else is sent to /login with the target page remembered.

import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './auth/AuthProvider.jsx';
import { needsLogin, postLoginPath } from './lib/authHelpers.js';
import CustomerLayout from './components/CustomerLayout.jsx';
import { Spinner } from './components/Loading.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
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

// Protected customer pages: signed-in + verified + profile, else /login.
function RequireCustomer({ children }) {
  const { user, profile, profileLoaded, authReady, isVerified } = useAuth();
  const location = useLocation();
  if (!authReady) return <Spinner label="Getting things ready…" />;
  if (needsLogin({ user, isVerified, profile, profileLoaded })) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  if (!profileLoaded) return <Spinner label="Getting your profile…" />;
  return children;
}

// A signed-in, verified customer with a profile who opens /login is sent
// onward (remembered target or home). Signed-out visitors and unverified
// users (verify-email screen) may stay.
function LoginGate({ children }) {
  const { user, profile, profileLoaded, authReady, isVerified } = useAuth();
  const location = useLocation();
  if (!authReady) return <Spinner label="Getting things ready…" />;
  if (user && isVerified && !profileLoaded) return <Spinner label="Getting things ready…" />;
  if (user && isVerified && profile) {
    return <Navigate to={postLoginPath(location.state?.from)} replace />;
  }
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
  const location = useLocation();
  return (
    <>
      <ConfigNotice />
      <ErrorBoundary key={location.pathname}>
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

        {/* Public layout: guests can browse the menu and use the cart */}
        <Route element={<CustomerLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/privacy" element={<Privacy />} />
        </Route>

        {/* Protected: needs a signed-in, verified customer with a profile */}
        <Route
          element={
            <RequireCustomer>
              <CustomerLayout />
            </RequireCustomer>
          }
        >
          <Route path="/pay/:orderId" element={<Pay />} />
          <Route path="/order/:orderId/done" element={<OrderDone />} />
          <Route path="/orders" element={<Orders />} />
          <Route path="/orders/:orderId" element={<OrderDetail />} />
          <Route path="/account" element={<Account />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </ErrorBoundary>
    </>
  );
}

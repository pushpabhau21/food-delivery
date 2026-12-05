// AdminGuard — verifies the signed-in user has an admins/{uid} document AND
// the password provider (section 7.1). Anonymous customers can NEVER pass.

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { onAuthStateChanged, signOut as fbSignOut } from 'firebase/auth';
import { auth, isFirebaseConfigured } from '../firebase.js';
import { fetchAdminProfile } from '../services/adminService.js';
import { Spinner } from '../components/Loading.jsx';

const AdminContext = createContext(null);

export function AdminProvider({ children }) {
  const [admin, setAdmin] = useState(undefined); // undefined = still checking
  const [error, setError] = useState(null);

  const recheck = useCallback(async () => {
    if (!isFirebaseConfigured) {
      setAdmin(null);
      return null;
    }
    try {
      const profile = await fetchAdminProfile();
      setAdmin(profile);
      return profile;
    } catch (err) {
      setError(err?.message || 'Could not verify admin access.');
      setAdmin(null);
      return null;
    }
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured) {
      setAdmin(null);
      return undefined;
    }
    let cancelled = false;
    const unsub = onAuthStateChanged(auth, async () => {
      if (cancelled) return;
      // Re-check on every auth change (sign-in, sign-out, token refresh).
      await recheck();
    });
    return () => {
      cancelled = true;
      unsub();
    };
  }, [recheck]);

  const signOut = useCallback(async () => {
    if (isFirebaseConfigured) await fbSignOut(auth);
    setAdmin(null);
  }, []);

  const value = useMemo(
    () => ({ admin, error, recheck, signOut, loading: admin === undefined }),
    [admin, error, recheck, signOut]
  );

  return <AdminContext.Provider value={value}>{children}</AdminContext.Provider>;
}

export function useAdmin() {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error('useAdmin must be used inside <AdminProvider>');
  return ctx;
}

/** Wraps admin screens: loading → spinner, no admin → sent to /admin/login. */
export default function AdminGuard({ children, ownerOnly = false }) {
  const { admin, loading } = useAdmin();

  if (loading) {
    return (
      <div className="min-h-screen bg-cream grid place-items-center">
        <Spinner label="Checking access…" />
      </div>
    );
  }

  if (!admin) return <Navigate to="/admin/login" replace />;

  if (ownerOnly && admin.role !== 'owner') {
    return <Navigate to="/admin/dashboard" replace />;
  }

  return children;
}

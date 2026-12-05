// AuthProvider — one interface for both login modes (section 10).
// guest mode (default): anonymous sign-in + name, phone NOT verified.
// phone mode: OTP via Firebase Auth (only works after upgrading to Blaze).

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInAnonymously,
  signOut as fbSignOut,
  signInWithPhoneNumber,
  RecaptchaVerifier,
} from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp, onSnapshot } from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from '../firebase.js';
import { AUTH_MODE, isPhoneMode, toE164India } from './authModes.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);        // Firebase user (may be anonymous)
  const [profile, setProfile] = useState(null);  // users/{uid} document
  const [profileLoaded, setProfileLoaded] = useState(false); // first snapshot arrived
  const [authReady, setAuthReady] = useState(false);
  const [error, setError] = useState(null);
  const confirmationRef = useRef(null); // phone-mode confirmation result
  const recaptchaRef = useRef(null);

  // Restore the session (Firebase persists anonymous users too).
  useEffect(() => {
    if (!isFirebaseConfigured) {
      setAuthReady(true);
      return undefined;
    }
    const unsub = onAuthStateChanged(
      auth,
      (u) => {
        setUser(u);
        setAuthReady(true);
      },
      (err) => {
        setError(err.message);
        setAuthReady(true);
      }
    );
    return unsub;
  }, []);

  // Live profile: name, phone, preferences, saved addresses live here.
  // profileLoaded distinguishes "still loading" from "no profile yet" so the
  // route guards do not bounce a refreshing user to /login → home.
  useEffect(() => {
    if (!user) {
      setProfile(null);
      setProfileLoaded(false);
      return undefined;
    }
    const ref = doc(db, 'users', user.uid);
    const unsub = onSnapshot(
      ref,
      (snap) => {
        setProfile(snap.exists() ? { id: snap.id, ...snap.data() } : null);
        setProfileLoaded(true);
      },
      () => {
        setProfile(null);
        setProfileLoaded(true);
      }
    );
    return unsub;
  }, [user]);

  // Guest mode: anonymous sign-in, then create users/{uid} (section 4.1).
  const signInGuest = useCallback(async (name) => {
    if (!isFirebaseConfigured) {
      throw new Error(
        'Firebase is not configured yet. Copy .env.example to .env, add your Firebase keys and restart the dev server (see README).'
      );
    }
    setError(null);
    let current = auth.currentUser;
    if (!current) {
      const cred = await signInAnonymously(auth);
      current = cred.user;
    }
    const ref = doc(db, 'users', current.uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        name: String(name || '').trim(),
        phone: '',
        preferences: { jain: false },
        createdAt: serverTimestamp(),
      });
    }
    setUser(current);
    return current;
  }, []);

  // Phone mode (Blaze only): send OTP to +91XXXXXXXXXX.
  const signInWithPhone = useCallback(async (phone) => {
    if (!isFirebaseConfigured) throw new Error('Firebase is not configured yet (see README).');
    if (!isPhoneMode()) throw new Error('Phone login is disabled. Set VITE_AUTH_MODE=phone after upgrading to Blaze.');
    setError(null);
    if (!recaptchaRef.current) {
      recaptchaRef.current = new RecaptchaVerifier(auth, 'recaptcha-anchor', { size: 'invisible' });
    }
    const confirmation = await signInWithPhoneNumber(auth, toE164India(phone), recaptchaRef.current);
    confirmationRef.current = confirmation;
    return true;
  }, []);

  // Phone mode: confirm the 6-digit code.
  const confirmOtp = useCallback(async (code) => {
    if (!isFirebaseConfigured) throw new Error('Firebase is not configured yet (see README).');
    if (!confirmationRef.current) throw new Error('Request the code first.');
    const cred = await confirmationRef.current.confirm(String(code || '').trim());
    const ref = doc(db, 'users', cred.user.uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        name: '',
        phone: '',
        preferences: { jain: false },
        createdAt: serverTimestamp(),
      });
    }
    setUser(cred.user);
    return cred.user;
  }, []);

  const signOut = useCallback(async () => {
    confirmationRef.current = null;
    if (isFirebaseConfigured) await fbSignOut(auth);
    setUser(null);
    setProfile(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      profile,
      profileLoaded,
      authReady,
      error,
      mode: AUTH_MODE,
      isPhoneMode: isPhoneMode(),
      signInGuest,
      signInWithPhone,
      confirmOtp,
      signOut,
      configured: isFirebaseConfigured,
    }),
    [user, profile, profileLoaded, authReady, error, signInGuest, signInWithPhone, confirmOtp, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

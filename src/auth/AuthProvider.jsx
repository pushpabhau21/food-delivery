// AuthProvider — customer accounts (Part C): Google + Email/Password with
// email verification. Guests (signed out) can browse the menu and use the
// cart, but protected pages redirect to /login. There is NO anonymous
// sign-in any more; a leftover anonymous session is signed out on start.
// Phone mode (VITE_AUTH_MODE=phone) stays in place below, disabled until
// the Blaze upgrade — it must still compile.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signOut as fbSignOut,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  updateProfile as fbUpdateProfile,
  signInWithPhoneNumber,
  RecaptchaVerifier,
} from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp, onSnapshot } from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from '../firebase.js';
import { AUTH_MODE, isPhoneMode, toE164India } from './authModes.js';
import { googleFallbackName } from '../lib/authHelpers.js';

const AuthContext = createContext(null);

function providerOf(u) {
  return u?.providerData?.[0]?.providerId || '';
}

// Google accounts are always verified; email/password only after the
// verification link was clicked AND the token refreshed (emailVerified).
function computeVerified(u) {
  if (!u) return false;
  if (providerOf(u) === 'google.com') return true;
  return u.emailVerified === true;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);        // Firebase user (real account)
  const [profile, setProfile] = useState(null);  // users/{uid} document
  const [profileLoaded, setProfileLoaded] = useState(false); // first snapshot arrived
  const [authReady, setAuthReady] = useState(false);
  const [error, setError] = useState(null);
  const [, setAuthTick] = useState(0); // bumped after reload() so emailVerified re-renders
  const confirmationRef = useRef(null); // phone-mode confirmation result
  const recaptchaRef = useRef(null);

  const isVerified = computeVerified(user);
  const isAnonymous = false; // account mode: anonymous sign-in no longer exists

  // Create users/{uid} if missing. Never overwrites an existing profile.
  // Rules require a verified email + matching stored email, so callers must
  // only call this for verified users (Google always; email/password after
  // verification). Returns the created/existing profile data if known.
  const ensureProfile = useCallback(async (u, fallbackName) => {
    if (!isFirebaseConfigured || !u || !u.email) return null;
    const ref = doc(db, 'users', u.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) return { id: snap.id, ...snap.data() };
    const name = googleFallbackName(fallbackName || u.displayName, u.email);
    await setDoc(ref, {
      name,
      phone: '',
      email: u.email,
      preferences: { jain: false },
      createdAt: serverTimestamp(),
    });
    return { id: u.uid, name, phone: '', email: u.email, preferences: { jain: false } };
  }, []);

  // Restore the session (Firebase persists real accounts). Also handles the
  // Google redirect fallback and signs out any leftover anonymous session.
  useEffect(() => {
    if (!isFirebaseConfigured) {
      setAuthReady(true);
      return undefined;
    }
    let cancelled = false;
    (async () => {
      try {
        const result = await getRedirectResult(auth);
        if (result?.user && !cancelled) {
          setUser(result.user);
          if (computeVerified(result.user)) {
            await ensureProfile(result.user).catch(() => {});
          }
        }
      } catch {
        /* redirect result errors surface on the login page if retried */
      }
    })();

    const unsub = onAuthStateChanged(
      auth,
      async (u) => {
        if (cancelled) return;
        // Leftover anonymous session from earlier testing: end it so the
        // visitor becomes a clean signed-out guest (menu still browsable).
        if (u && u.isAnonymous) {
          try { await fbSignOut(auth); } catch { /* ignore */ }
          if (!cancelled) { setUser(null); setAuthReady(true); }
          return;
        }
        setUser(u);
        setAuthReady(true);
        // Verified user with no profile yet (e.g. just verified their email,
        // or a first Google sign-in): create the profile now that the rules
        // allow it. Best-effort — the login/cart flows also call this.
        if (u && computeVerified(u)) {
          try {
            const ref = doc(db, 'users', u.uid);
            const snap = await getDoc(ref);
            if (!snap.exists()) await ensureProfile(u);
          } catch { /* profile snapshot below reports the truth */ }
        }
      },
      (err) => {
        setError(err.message);
        setAuthReady(true);
      }
    );
    return () => {
      cancelled = true;
      unsub();
    };
  }, [ensureProfile]);

  // Live profile: name, phone, email, preferences live here.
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
        // e.g. unverified email/password user: rules deny the read until
        // verified. Treat as "no profile yet" (verify screen handles it).
        setProfile(null);
        setProfileLoaded(true);
      }
    );
    return unsub;
  }, [user]);

  function assertConfigured() {
    if (!isFirebaseConfigured) {
      throw new Error(
        'Firebase is not configured yet. Copy .env.example to .env, add your Firebase keys and restart the dev server (see README).'
      );
    }
  }

  // ---- Google (one tap; popup with redirect fallback) ---------------------
  const signInWithGoogle = useCallback(async () => {
    assertConfigured();
    setError(null);
    const provider = new GoogleAuthProvider();
    try {
      const cred = await signInWithPopup(auth, provider);
      setUser(cred.user);
      await ensureProfile(cred.user);
      return cred.user;
    } catch (err) {
      const code = err?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return { cancelled: true };
      }
      if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
        await signInWithRedirect(auth, provider);
        return { redirecting: true };
      }
      throw err;
    }
  }, [ensureProfile]);

  // ---- Email + password ---------------------------------------------------
  const signUpWithEmail = useCallback(async ({ name, email, password }) => {
    assertConfigured();
    setError(null);
    const cleanName = String(name || '').trim().replace(/\s+/g, ' ');
    const cred = await createUserWithEmailAndPassword(auth, String(email || '').trim(), password);
    await fbUpdateProfile(cred.user, { displayName: cleanName });
    await sendEmailVerification(cred.user);
    setUser(cred.user);
    // The rules require a verified email before users/{uid} can be created,
    // so the profile is created after verification (ensureProfile is also
    // called from refreshVerification and the auth-state listener). Try now
    // anyway for environments where verification is instant; ignore denial.
    try { await ensureProfile(cred.user, cleanName); } catch { /* created after verification */ }
    return cred.user;
  }, [ensureProfile]);

  const signInWithEmail = useCallback(async ({ email, password }) => {
    assertConfigured();
    setError(null);
    const cred = await signInWithEmailAndPassword(auth, String(email || '').trim(), password);
    setUser(cred.user);
    if (computeVerified(cred.user)) {
      await ensureProfile(cred.user).catch(() => {});
    }
    return cred.user;
  }, [ensureProfile]);

  // Neutral confirmation whether or not the account exists.
  const sendPasswordReset = useCallback(async (email) => {
    assertConfigured();
    try {
      await sendPasswordResetEmail(auth, String(email || '').trim());
    } catch (err) {
      const code = err?.code || '';
      if (code === 'auth/user-not-found' || code === 'auth/invalid-credential' || code === 'auth/invalid-email') {
        return true; // stay neutral — do not reveal whether the email exists
      }
      throw err;
    }
    return true;
  }, []);

  const resendVerification = useCallback(async () => {
    assertConfigured();
    const u = auth.currentUser;
    if (!u) throw new Error('Please sign in first.');
    await sendEmailVerification(u);
    return true;
  }, []);

  // After clicking the verification link: reload + force a fresh ID token so
  // the email_verified claim updates, then create the profile if needed.
  const refreshVerification = useCallback(async () => {
    assertConfigured();
    const u = auth.currentUser;
    if (!u) return false;
    await u.reload();
    await u.getIdToken(true);
    const fresh = auth.currentUser || u;
    setAuthTick((n) => n + 1); // user object is mutated by reload(); force a render
    if (computeVerified(fresh)) {
      await ensureProfile(fresh).catch(() => {});
      return true;
    }
    return false;
  }, [ensureProfile]);

  // ---- Phone mode (Blaze only, disabled) ----------------------------------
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
    setProfileLoaded(false);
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
      isVerified,
      isAnonymous,
      signInWithGoogle,
      signInWithEmail,
      signUpWithEmail,
      sendPasswordReset,
      resendVerification,
      refreshVerification,
      ensureProfile,
      signInWithPhone,
      confirmOtp,
      signOut,
      configured: isFirebaseConfigured,
    }),
    [user, profile, profileLoaded, authReady, error, isVerified, signInWithGoogle, signInWithEmail, signUpWithEmail, sendPasswordReset, resendVerification, refreshVerification, ensureProfile, signInWithPhone, confirmOtp, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

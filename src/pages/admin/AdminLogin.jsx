// Admin login (`/admin/login`) — Firebase Email/Password (section 7.1).
// Generic error text; "Forgot password?" sends a reset email.

import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { signInWithEmailAndPassword, sendPasswordResetEmail } from 'firebase/auth';
import { auth, isFirebaseConfigured } from '../../firebase.js';
import Logo from '../../components/Logo.jsx';
import { useAdmin } from '../../admin/AdminGuard.jsx';

export default function AdminLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null); // { tone, text }
  const navigate = useNavigate();
  const { recheck } = useAdmin();

  // Already signed in but not an active owner/staff (e.g. role 'removed'):
  // AdminGuard sends them here — explain plainly instead of a blank form.
  useEffect(() => {
    if (!isFirebaseConfigured || !auth?.currentUser) return undefined;
    let cancelled = false;
    recheck().then((admin) => {
      if (!cancelled && !admin) setMessage({ tone: 'error', text: 'You are not authorised.' });
    }).catch(() => {});
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage(null);
    try {
      if (!isFirebaseConfigured) throw new Error('CONFIG');
      await signInWithEmailAndPassword(auth, email.trim(), password);
      const admin = await recheck();
      if (admin) navigate('/admin/dashboard', { replace: true });
      else setMessage({ tone: 'error', text: 'You are not authorised.' });
    } catch (err) {
      if (err.message === 'CONFIG') {
        setMessage({ tone: 'error', text: 'Firebase is not configured. Add your keys to .env first (see README).' });
      } else if (err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
        // Generic message — never reveal which field was wrong (section 7.1).
        setMessage({ tone: 'error', text: 'Email or password is incorrect.' });
      } else if (err.code === 'auth/too-many-requests') {
        setMessage({ tone: 'error', text: 'Too many attempts. Please try again later.' });
      } else if (err.code === 'auth/network-request-failed') {
        setMessage({ tone: 'error', text: 'Network error. Check your connection and try again.' });
      } else if (err?.message === 'You are not authorised.') {
        setMessage({ tone: 'error', text: 'You are not authorised.' });
      } else {
        setMessage({ tone: 'error', text: 'Email or password is incorrect.' });
      }
    } finally {
      setBusy(false);
    }
  }

  async function forgotPassword() {
    setMessage(null);
    if (!isFirebaseConfigured) {
      setMessage({ tone: 'error', text: 'Firebase is not configured. Add your keys to .env first (see README).' });
      return;
    }
    if (!email.trim()) {
      setMessage({ tone: 'info', text: 'Enter your email first, then tap “Forgot password?”.' });
      return;
    }
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setMessage({ tone: 'success', text: 'Password reset email sent. Check your inbox.' });
    } catch {
      setMessage({ tone: 'error', text: 'Could not send the reset email. Check the address and try again.' });
    }
  }

  return (
    <div className="min-h-screen bg-cream flex items-center justify-center px-5 py-10">
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <Logo size={84} className="mx-auto" />
          <p className="mt-4 text-[11px] font-extrabold tracking-[0.3em] text-deep uppercase">Daily Healthy Kitchen</p>
          <h1 className="font-display font-extrabold text-2xl text-ink mt-2">Admin panel</h1>
        </div>

        <form onSubmit={submit} className="bg-white rounded-3xl shadow-card p-6 border border-hairline/60 space-y-4" noValidate>
          <div>
            <label htmlFor="a-email" className="block text-xs font-bold text-muted mb-1.5">
              Email
            </label>
            <input
              id="a-email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full min-h-[48px] rounded-2xl border border-hairline bg-cream px-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          <div>
            <label htmlFor="a-pass" className="block text-xs font-bold text-muted mb-1.5">
              Password
            </label>
            <input
              id="a-pass"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full min-h-[48px] rounded-2xl border border-hairline bg-cream px-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          {message && (
            <p
              role="alert"
              className={`text-sm font-bold ${message.tone === 'error' ? 'text-red-600' : message.tone === 'success' ? 'text-primary' : 'text-muted'}`}
            >
              {message.text}
            </p>
          )}

          <button
            type="submit"
            disabled={busy || !email || !password}
            className="w-full rounded-full bg-primary text-white font-extrabold text-sm min-h-[50px] hover:bg-deep transition-colors disabled:opacity-50"
          >
            {busy ? 'Signing in…' : 'Sign in'}
          </button>

          <button
            type="button"
            onClick={forgotPassword}
            className="w-full text-primary font-bold text-sm min-h-[44px] hover:underline"
          >
            Forgot password?
          </button>
        </form>

        <p className="text-center text-muted text-xs mt-6">
          Staff accounts are created in the Firebase console. See README → Team.
        </p>
      </div>
    </div>
  );
}

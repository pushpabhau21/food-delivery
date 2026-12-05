// Login / welcome (section 4.1) — shown only when the user has no profile.
// guest mode (default): name → anonymous sign-in.
// phone mode (Blaze, behind VITE_AUTH_MODE): +91 phone → 6-digit OTP.

import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Logo from '../../components/Logo.jsx';
import { useAuth } from '../../auth/AuthProvider.jsx';
import { validateName, validatePhone } from '../../lib/validators.js';

export default function Login() {
  const { signInGuest, signInWithPhone, confirmOtp, isPhoneMode, error } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState('name'); // name | phone | otp
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState(null);
  const [resendIn, setResendIn] = useState(0);
  const otpRef = useRef(null);

  // Resend timer for phone mode (30 s).
  useEffect(() => {
    if (resendIn <= 0) return undefined;
    const t = window.setInterval(() => setResendIn((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(t);
  }, [resendIn]);

  useEffect(() => {
    if (step === 'otp') otpRef.current?.focus();
  }, [step]);

  const nameValid = validateName(name) === null;

  async function continueWithGuest(e) {
    e.preventDefault();
    if (!nameValid || busy) return;
    setBusy(true);
    setFormError(null);
    try {
      await signInGuest(name);
      navigate('/', { replace: true });
    } catch (err) {
      setFormError(friendly(err));
    } finally {
      setBusy(false);
    }
  }

  async function sendCode(e) {
    e.preventDefault();
    if (validatePhone(phone) !== null || busy) return;
    setBusy(true);
    setFormError(null);
    try {
      await signInWithPhone(phone);
      setStep('otp');
      setResendIn(30);
    } catch (err) {
      setFormError(friendly(err));
    } finally {
      setBusy(false);
    }
  }

  async function verifyCode(e) {
    e.preventDefault();
    if (otp.replace(/\D/g, '').length !== 6 || busy) return;
    setBusy(true);
    setFormError(null);
    try {
      await confirmOtp(otp);
      navigate('/', { replace: true });
    } catch (err) {
      setFormError(friendly(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-cream flex flex-col items-center justify-center px-5 py-10">
      {/* Brand block */}
      <div className="flex flex-col items-center text-center">
        <Logo size={120} />
        <p className="mt-5 text-[11px] sm:text-xs font-extrabold tracking-[0.35em] text-deep uppercase">
          Daily Healthy Kitchen
        </p>
        <h1 className="font-display font-extrabold text-3xl sm:text-4xl text-ink mt-3">Fresh • Healthy • Tasty</h1>
        <p className="text-muted mt-1.5">Good Food • Good Mood</p>
      </div>

      {/* Card */}
      <div className="bg-white rounded-3xl shadow-card w-full max-w-md mt-8 p-6 sm:p-7 border border-hairline/60">
        {!isPhoneMode && (
          <form onSubmit={continueWithGuest} noValidate>
            <label htmlFor="guest-name" className="block text-[11px] font-extrabold tracking-[0.2em] text-muted uppercase mb-2">
              Enter your name
            </label>
            <input
              id="guest-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              autoComplete="name"
              maxLength={60}
              className="w-full h-13 min-h-[52px] rounded-2xl border border-hairline bg-cream px-4 text-base text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-primary"
            />
            {name.length > 0 && !nameValid && (
              <p className="text-red-600 text-xs font-semibold mt-2" role="alert">
                {validateName(name)}
              </p>
            )}
            <button
              type="submit"
              disabled={!nameValid || busy}
              className={`w-full mt-5 rounded-full font-extrabold text-base min-h-[52px] transition-colors ${
                nameValid && !busy
                  ? 'bg-primary text-white hover:bg-deep'
                  : 'bg-mint text-primary/60 cursor-not-allowed'
              }`}
            >
              {busy ? 'Please wait…' : 'Continue'}
            </button>
          </form>
        )}

        {isPhoneMode && step === 'name' && (
          <form onSubmit={(e) => { e.preventDefault(); setStep('phone'); }} noValidate>
            <label htmlFor="phone-start" className="block text-[11px] font-extrabold tracking-[0.2em] text-muted uppercase mb-2">
              Enter your name
            </label>
            <input
              id="phone-start"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              autoComplete="name"
              maxLength={60}
              className="w-full h-13 min-h-[52px] rounded-2xl border border-hairline bg-cream px-4 text-base focus:outline-none focus:ring-2 focus:ring-primary"
            />
            <button
              type="submit"
              disabled={!nameValid}
              className={`w-full mt-5 rounded-full font-extrabold text-base min-h-[52px] ${
                nameValid ? 'bg-primary text-white hover:bg-deep' : 'bg-mint text-primary/60 cursor-not-allowed'
              }`}
            >
              Continue
            </button>
          </form>
        )}

        {isPhoneMode && step === 'phone' && (
          <form onSubmit={sendCode} noValidate>
            <label htmlFor="phone-num" className="block text-[11px] font-extrabold tracking-[0.2em] text-muted uppercase mb-2">
              Enter your mobile number
            </label>
            <div className="flex gap-2">
              <span className="h-13 min-h-[52px] rounded-2xl border border-hairline bg-cream px-4 grid place-items-center font-bold text-ink">
                +91
              </span>
              <input
                id="phone-num"
                type="tel"
                inputMode="numeric"
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                placeholder="10-digit mobile number"
                autoComplete="tel-national"
                className="flex-1 h-13 min-h-[52px] rounded-2xl border border-hairline bg-cream px-4 text-base focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
            <button
              type="submit"
              disabled={validatePhone(phone) !== null}
              className={`w-full mt-5 rounded-full font-extrabold text-base min-h-[52px] ${
                validatePhone(phone) === null ? 'bg-primary text-white hover:bg-deep' : 'bg-mint text-primary/60 cursor-not-allowed'
              }`}
            >
              Send code
            </button>
            <button type="button" onClick={() => setStep('name')} className="w-full mt-3 text-sm font-bold text-muted">
              ← Back
            </button>
          </form>
        )}

        {isPhoneMode && step === 'otp' && (
          <form onSubmit={verifyCode} noValidate>
            <label htmlFor="otp-code" className="block text-[11px] font-extrabold tracking-[0.2em] text-muted uppercase mb-2">
              Enter the 6-digit code
            </label>
            <input
              id="otp-code"
              ref={otpRef}
              type="text"
              inputMode="numeric"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="••••••"
              autoComplete="one-time-code"
              className="w-full h-13 min-h-[52px] rounded-2xl border border-hairline bg-cream px-4 text-center text-xl tracking-[0.4em] font-bold focus:outline-none focus:ring-2 focus:ring-primary"
            />
            <p className="text-muted text-xs mt-2">Sent to +91 {phone}</p>
            <button
              type="submit"
              disabled={otp.length !== 6 || busy}
              className={`w-full mt-5 rounded-full font-extrabold text-base min-h-[52px] ${
                otp.length === 6 && !busy ? 'bg-primary text-white hover:bg-deep' : 'bg-mint text-primary/60 cursor-not-allowed'
              }`}
            >
              {busy ? 'Verifying…' : 'Verify'}
            </button>
            <button
              type="button"
              disabled={resendIn > 0}
              onClick={async () => {
                try {
                  await signInWithPhone(phone);
                  setResendIn(30);
                } catch (err) {
                  setFormError(friendly(err));
                }
              }}
              className="w-full mt-3 text-sm font-bold text-primary disabled:text-muted"
            >
              {resendIn > 0 ? `Resend code in ${resendIn}s` : 'Resend code'}
            </button>
          </form>
        )}

        {(formError || error) && (
          <p className="text-red-600 text-sm font-semibold mt-4 text-center" role="alert">
            {formError || error}
          </p>
        )}
      </div>

      <p className="text-muted text-xs font-semibold tracking-wide mt-8">100% Pure Vegetarian · Malegaon</p>
    </div>
  );
}

function friendly(err) {
  const code = err?.code || '';
  if (code === 'auth/operation-not-allowed') return 'Login is not enabled yet in the Firebase console (see README).';
  if (code === 'auth/invalid-phone-number') return 'Enter a valid 10-digit mobile number.';
  if (code === 'auth/too-many-requests') return 'Too many attempts. Please try again later.';
  if (code === 'permission-denied') return 'Could not save your details. Please check your connection and try again.';
  return err?.message || 'Something went wrong. Please try again.';
}

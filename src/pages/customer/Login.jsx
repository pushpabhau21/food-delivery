// Login (`/login`) — Part C account mode: Google + Email/Password with
// email verification. Guests may also just browse the menu (link below).
// Phone mode (VITE_AUTH_MODE=phone, Blaze only) is kept at the bottom of
// this file's render, disabled unless that mode is switched on.
// Look follows reference screenshot #0 (Part B): cream page, round logo,
// "DAILY HEALTHY KITCHEN", "Fresh • Healthy • Tasty", white card.

import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Logo from '../../components/Logo.jsx';
import { useAuth } from '../../auth/AuthProvider.jsx';
import { IconMail, IconEye, IconEyeOff } from '../../components/icons.jsx';
import { validateName, validatePhone, validateEmail, validatePassword } from '../../lib/validators.js';
import { postLoginPath } from '../../lib/authHelpers.js';

function GoogleG() {
  return (
    <svg className="w-5 h-5 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C41 35.4 44 30.2 44 24c0-1.3-.1-2.6-.4-3.9z" />
    </svg>
  );
}

const inputCls =
  'w-full h-[56px] rounded-[18px] bg-beige border border-hairline px-4 text-base text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-primary';
const labelCls = 'block text-[15px] font-bold text-muted uppercase tracking-wide mb-2';

export default function Login() {
  const {
    user, isVerified, signInWithGoogle, signInWithEmail, signUpWithEmail,
    sendPasswordReset, resendVerification, refreshVerification, signOut,
    isPhoneMode, signInWithPhone, confirmOtp,
  } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = postLoginPath(location.state?.from);

  const [tab, setTab] = useState('signin'); // signin | signup
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState(null);
  const [showForgot, setShowForgot] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotSent, setForgotSent] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const [verifyMsg, setVerifyMsg] = useState(null);

  // Phone-mode (disabled) state
  const [phoneStep, setPhoneStep] = useState('name'); // name | phone | otp
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const otpRef = useRef(null);
  useEffect(() => { if (phoneStep === 'otp') otpRef.current?.focus(); }, [phoneStep]);

  // 60-second resend cooldown (verify screen + phone OTP resend uses 30s text below)
  useEffect(() => {
    if (resendIn <= 0) return undefined;
    const t = window.setInterval(() => setResendIn((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(t);
  }, [resendIn]);

  const nameValid = validateName(name) === null;

  function goAfterLogin(u) {
    if (u && !u.emailVerified && (u.providerData?.[0]?.providerId || '') !== 'google.com') {
      return; // verify-email screen shows (user && !isVerified below)
    }
    navigate(from, { replace: true });
  }

  async function handleGoogle() {
    if (busy) return;
    setBusy(true); setFormError(null);
    try {
      const res = await signInWithGoogle();
      if (res && res.cancelled) return; // user closed popup — no error banner
      if (res && res.redirecting) return; // browser is leaving for Google
      goAfterLogin(res);
    } catch (err) {
      setFormError(friendly(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleSignIn(e) {
    e.preventDefault();
    if (busy) return;
    const emailErr = validateEmail(email);
    if (emailErr) { setFormError(emailErr); return; }
    if (!password) { setFormError('Please enter your password.'); return; }
    setBusy(true); setFormError(null);
    try {
      const u = await signInWithEmail({ email, password });
      goAfterLogin(u);
    } catch (err) {
      setFormError(friendly(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleSignUp(e) {
    e.preventDefault();
    if (busy) return;
    const nameErr = validateName(name);
    const emailErr = validateEmail(email);
    const passErr = validatePassword(password);
    if (nameErr || emailErr || passErr) { setFormError(nameErr || emailErr || passErr); return; }
    setBusy(true); setFormError(null);
    try {
      await signUpWithEmail({ name, email, password });
      setResendIn(60);
      // verify-email screen shows automatically (user && !isVerified)
    } catch (err) {
      setFormError(friendly(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleForgot(e) {
    e.preventDefault();
    if (busy) return;
    const emailErr = validateEmail(forgotEmail || email);
    if (emailErr) { setFormError(emailErr); return; }
    setBusy(true); setFormError(null);
    try {
      await sendPasswordReset((forgotEmail || email).trim());
      setForgotSent(true);
    } catch (err) {
      setFormError(friendly(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleVerified() {
    if (busy) return;
    setBusy(true); setVerifyMsg(null);
    try {
      const ok = await refreshVerification();
      if (ok) navigate(from, { replace: true });
      else setVerifyMsg('Your email is not verified yet.');
    } catch {
      setVerifyMsg('Your email is not verified yet.');
    } finally {
      setBusy(false);
    }
  }

  async function handleResend() {
    if (busy || resendIn > 0) return;
    setBusy(true); setVerifyMsg(null);
    try {
      await resendVerification();
      setResendIn(60);
      setVerifyMsg('Verification email sent again. Please check your inbox and spam folder.');
    } catch (err) {
      setVerifyMsg(friendly(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleDifferentAccount() {
    await signOut();
    setFormError(null);
    setVerifyMsg(null);
  }

  // ---- Phone mode (Blaze only, disabled by default) ------------------------
  async function sendCode(e) {
    e.preventDefault();
    if (validatePhone(phone) !== null || busy) return;
    setBusy(true); setFormError(null);
    try {
      await signInWithPhone(phone);
      setPhoneStep('otp');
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
    setBusy(true); setFormError(null);
    try {
      await confirmOtp(otp);
      navigate(from, { replace: true });
    } catch (err) {
      setFormError(friendly(err));
    } finally {
      setBusy(false);
    }
  }

  const brand = (
    <div className="flex flex-col items-center text-center">
      <Logo size={175} className="shadow-pop" />
      <p className="mt-6 text-[16px] font-bold tracking-[0.3em] text-deep uppercase">Daily Healthy Kitchen</p>
      <h1 className="font-display font-extrabold text-[34px] sm:text-[38px] leading-tight text-deep mt-2">
        Fresh • Healthy • Tasty
      </h1>
      <p className="text-muted text-[18px] mt-1">Good Food • Good Mood</p>
    </div>
  );

  // ---- Verify-email screen -------------------------------------------------
  if (user && !isVerified && !isPhoneMode) {
    return (
      <div className="min-h-screen bg-cream flex flex-col items-center justify-center px-5 py-10">
        {brand}
        <div className="bg-white rounded-[32px] shadow-card w-full max-w-[560px] mt-8 p-6 text-center">
          <div className="w-[100px] h-[100px] rounded-full bg-mint text-primary grid place-items-center mx-auto">
            <IconMail className="w-11 h-11" />
          </div>
          <h2 className="font-display font-extrabold text-[28px] text-deep mt-5">Verify your email</h2>
          <p className="text-muted text-base mt-2 max-w-md mx-auto">
            We sent a link to <span className="font-bold text-ink">{user.email}</span>. Click it, then come back
            and press the button below. Check your spam folder if you cannot find it.
          </p>
          {verifyMsg && (
            <p className={`text-sm font-bold mt-4 ${verifyMsg.includes('not verified') ? 'text-red-600' : 'text-primary'}`} role="alert">
              {verifyMsg}
            </p>
          )}
          <button
            type="button"
            onClick={handleVerified}
            disabled={busy}
            className="w-full mt-6 h-[56px] rounded-[20px] bg-primary text-white font-extrabold text-base hover:bg-deep transition-colors disabled:opacity-60"
          >
            {busy ? 'Checking…' : 'I have verified'}
          </button>
          <button
            type="button"
            onClick={handleResend}
            disabled={busy || resendIn > 0}
            className="w-full mt-3 h-[52px] rounded-[18px] bg-white border border-hairline text-deep font-extrabold text-sm hover:bg-mint transition-colors disabled:opacity-60"
          >
            {resendIn > 0 ? `Resend email (${resendIn}s)` : 'Resend email'}
          </button>
          <button
            type="button"
            onClick={handleDifferentAccount}
            disabled={busy}
            className="mt-4 text-primary font-bold text-sm min-h-[44px] hover:underline disabled:opacity-60"
          >
            Use a different account
          </button>
        </div>
        <p className="text-muted text-sm mt-6">100% Pure Vegetarian · Malegaon</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-cream flex flex-col items-center justify-center px-5 py-10">
      {brand}

      <div className="bg-white rounded-[32px] shadow-card w-full max-w-[560px] mt-8 p-6">
        {isPhoneMode ? (
          <>
            {phoneStep === 'name' && (
              <form onSubmit={(e) => { e.preventDefault(); setPhoneStep('phone'); }} noValidate>
                <label htmlFor="phone-start" className={labelCls}>Enter your name</label>
                <input id="phone-start" type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" autoComplete="name" maxLength={60} className={inputCls} />
                <button type="submit" disabled={!nameValid} className={`w-full mt-5 h-[56px] rounded-[20px] font-extrabold text-base text-white ${nameValid ? 'bg-primary hover:bg-deep' : 'bg-disabled cursor-not-allowed'}`}>Continue</button>
              </form>
            )}
            {phoneStep === 'phone' && (
              <form onSubmit={sendCode} noValidate>
                <label htmlFor="phone-num" className={labelCls}>Enter your mobile number</label>
                <div className="flex gap-2">
                  <span className="h-[56px] rounded-[18px] bg-beige border border-hairline px-4 grid place-items-center font-bold text-ink">+91</span>
                  <input id="phone-num" type="tel" inputMode="numeric" value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="10-digit mobile number" autoComplete="tel-national" className={inputCls} />
                </div>
                <button type="submit" disabled={validatePhone(phone) !== null || busy} className="w-full mt-5 h-[56px] rounded-[20px] bg-primary text-white font-extrabold text-base hover:bg-deep disabled:opacity-60">Send code</button>
                <div id="recaptcha-anchor" />
              </form>
            )}
            {phoneStep === 'otp' && (
              <form onSubmit={verifyCode} noValidate>
                <label htmlFor="phone-otp" className={labelCls}>Enter the 6-digit code</label>
                <input id="phone-otp" ref={otpRef} type="text" inputMode="numeric" autoComplete="one-time-code" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="• • • • • •" className={inputCls} />
                <button type="submit" disabled={otp.length !== 6 || busy} className="w-full mt-5 h-[56px] rounded-[20px] bg-primary text-white font-extrabold text-base hover:bg-deep disabled:opacity-60">Verify &amp; continue</button>
              </form>
            )}
          </>
        ) : (
          <>
            {/* Tabs */}
            <div className="grid grid-cols-2 bg-beige border border-hairline rounded-full p-1" role="tablist" aria-label="Sign in or create account">
              {[
                { id: 'signin', label: 'Sign in' },
                { id: 'signup', label: 'Create account' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === t.id}
                  onClick={() => { setTab(t.id); setFormError(null); }}
                  className={`h-11 rounded-full font-extrabold text-sm transition-colors ${tab === t.id ? 'bg-primary text-white' : 'text-muted hover:text-deep'}`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Google */}
            <button
              type="button"
              onClick={handleGoogle}
              disabled={busy}
              className="w-full mt-5 h-[56px] rounded-[18px] bg-white border border-hairline text-ink font-bold text-base inline-flex items-center justify-center gap-3 hover:bg-mint/60 transition-colors disabled:opacity-60"
            >
              <GoogleG /> Continue with Google
            </button>

            <div className="flex items-center gap-3 my-5" aria-hidden="true">
              <span className="flex-1 h-px bg-hairline" />
              <span className="text-muted text-sm font-semibold">or</span>
              <span className="flex-1 h-px bg-hairline" />
            </div>

            {formError && (
              <p className="text-red-600 text-sm font-bold mb-4" role="alert">{formError}</p>
            )}

            {tab === 'signin' ? (
              <>
              <form onSubmit={handleSignIn} noValidate className="space-y-4">
                <div>
                  <label htmlFor="login-email" className={labelCls}>Email</label>
                  <input id="login-email" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className={inputCls} />
                </div>
                <div>
                  <label htmlFor="login-password" className={labelCls}>Password</label>
                  <div className="relative">
                    <input id="login-password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Your password" className={`${inputCls} pr-14`} />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-11 h-11 grid place-items-center text-muted hover:text-deep"
                    >
                      {showPassword ? <IconEyeOff /> : <IconEye />}
                    </button>
                  </div>
                </div>
                <button type="submit" disabled={busy} className="w-full h-[56px] rounded-[20px] bg-primary text-white font-extrabold text-base hover:bg-deep transition-colors disabled:opacity-60">
                  {busy ? 'Signing in…' : 'Sign in'}
                </button>
              </form>
              <div className="mt-2">
                {!showForgot ? (
                  <button type="button" onClick={() => { setShowForgot(true); setForgotEmail(email); setForgotSent(false); }} className="w-full text-primary font-bold text-sm min-h-[44px] hover:underline">
                    Forgot password?
                  </button>
                ) : (
                  <div className="rounded-[18px] bg-beige border border-hairline p-4">
                    {forgotSent ? (
                      <p className="text-primary text-sm font-bold" role="status">
                        If an account exists for that email, a reset link has been sent. Please check your inbox.
                      </p>
                    ) : (
                      <form onSubmit={handleForgot} noValidate>
                        <label htmlFor="forgot-email" className={labelCls}>Email</label>
                        <input id="forgot-email" type="email" inputMode="email" autoComplete="email" value={forgotEmail} onChange={(e) => setForgotEmail(e.target.value)} placeholder="you@example.com" className={inputCls} />
                        <button type="submit" disabled={busy} className="w-full mt-3 h-[50px] rounded-[16px] bg-primary text-white font-extrabold text-sm hover:bg-deep disabled:opacity-60">
                          {busy ? 'Sending…' : 'Send reset link'}
                        </button>
                      </form>
                    )}
                  </div>
                )}
              </div>
              </>
            ) : (
              <form onSubmit={handleSignUp} noValidate className="space-y-4">
                <div>
                  <label htmlFor="signup-name" className={labelCls}>Full name</label>
                  <input id="signup-name" type="text" autoComplete="name" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" className={inputCls} />
                </div>
                <div>
                  <label htmlFor="signup-email" className={labelCls}>Email</label>
                  <input id="signup-email" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className={inputCls} />
                </div>
                <div>
                  <label htmlFor="signup-password" className={labelCls}>Password</label>
                  <div className="relative">
                    <input id="signup-password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Choose a password" className={`${inputCls} pr-14`} />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-11 h-11 grid place-items-center text-muted hover:text-deep"
                    >
                      {showPassword ? <IconEyeOff /> : <IconEye />}
                    </button>
                  </div>
                  <p className="text-muted text-xs mt-1.5">At least 8 characters.</p>
                </div>
                <button type="submit" disabled={busy} className="w-full h-[56px] rounded-[20px] bg-primary text-white font-extrabold text-base hover:bg-deep transition-colors disabled:opacity-60">
                  {busy ? 'Creating account…' : 'Create account'}
                </button>
                <p className="text-muted text-xs text-center">
                  By continuing you agree to our{' '}
                  <Link to="/privacy" className="text-primary font-bold underline">Privacy Policy</Link>.
                </p>
              </form>
            )}
          </>
        )}
        {formError && isPhoneMode && (
          <p className="text-red-600 text-sm font-bold mt-4" role="alert">{formError}</p>
        )}
      </div>

      {!isPhoneMode && (
        <Link to="/" className="text-primary font-bold text-sm mt-6 min-h-[44px] inline-flex items-center hover:underline">
          Continue browsing the menu
        </Link>
      )}
      <p className="text-muted text-sm mt-1">100% Pure Vegetarian · Malegaon</p>
    </div>
  );
}

function friendly(err) {
  const code = err?.code || '';
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Email or password is incorrect.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'This email already has an account. Try signing in, use Google, or reset your password.';
  }
  if (code === 'auth/weak-password') return 'Choose a password with at least 8 characters.';
  if (code === 'auth/too-many-requests') return 'Too many attempts. Please try again later.';
  if (code === 'auth/network-request-failed') return 'Network error. Check your connection and try again.';
  if (code === 'auth/account-exists-with-different-credential') {
    return 'This email is registered with another sign-in method. Use that method instead.';
  }
  if (code === 'auth/operation-not-allowed') return 'This sign-in method is not enabled yet. Please try another way.';
  if (code === 'permission-denied') return 'Could not save your details. Please try again.';
  if (code === 'auth/invalid-email') return 'Enter a valid email address.';
  if (code === 'auth/invalid-phone-number') return 'Enter a valid 10-digit mobile number.';
  return 'Something went wrong. Please try again.';
}

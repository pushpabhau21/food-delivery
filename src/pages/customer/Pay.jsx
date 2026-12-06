// Pay (`/pay/:orderId`) — prepaid only (section 4.5).
// The order exists with status `awaiting_payment`. NOTHING navigates to Order
// Done automatically: the customer must confirm they paid (with an optional
// 12-digit UTR), which moves the order to `payment_submitted` and only then
// alerts the admin. Desktop also shows a QR code + "Copy UPI ID".

import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import QRCode from 'qrcode';
import { useSettings } from '../../context/SettingsContext.jsx';
import { useAuth } from '../../auth/AuthProvider.jsx';
import { rupees } from '../../lib/format.js';
import { buildUpiLink } from '../../lib/upi.js';
import { validatePaymentUtr } from '../../lib/validators.js';
import { subscribeOrder, confirmPaymentSubmitted, cancelMyUnpaidOrder } from '../../services/orderService.js';
import { Spinner } from '../../components/Loading.jsx';
import { IconArrowLeft, IconBag, IconCheck } from '../../components/icons.jsx';
import { useToast } from '../../components/Toast.jsx';

function isMobileDevice() {
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
}

export default function Pay() {
  const { orderId } = useParams();
  const { settings } = useSettings();
  const { user } = useAuth();
  const { show } = useToast();
  const navigate = useNavigate();

  const [order, setOrder] = useState(undefined); // undefined = loading
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [tappedPay, setTappedPay] = useState(false); // mobile: UPI app opened
  const [showConfirmCard, setShowConfirmCard] = useState(false); // "Did you complete…?"
  const [showUtrStep, setShowUtrStep] = useState(false); // UTR entry step
  const [utr, setUtr] = useState('');
  const [utrError, setUtrError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const mobile = useRef(isMobileDevice()).current;

  const activeUpi = useMemo(
    () => (settings?.payments?.upiAccounts || []).find((a) => a.active) || null,
    [settings]
  );

  // Derived (never stored in state): calling setState during render with this
  // value caused a React "too many re-renders" crash.
  const { upiLink, upiError } = useMemo(() => {
    try {
      return {
        upiLink: buildUpiLink({
          vpa: activeUpi?.vpa,
          payeeName: activeUpi?.payeeName,
          amount: order?.pricing?.total ?? 0,
          orderId: order?.orderId,
        }),
        upiError: null,
      };
    } catch (err) {
      return { upiLink: '', upiError: err.message };
    }
  }, [activeUpi, order]);

  // Load the order (live) — redirect home if it is missing or someone else's.
  useEffect(() => {
    const unsub = subscribeOrder(
      orderId,
      (o) => {
        if (!o || (user && o.uid !== user.uid)) {
          setOrder(null);
          navigate('/', { replace: true });
          return;
        }
        setOrder(o);
      },
      () => {
        setOrder(null);
        navigate('/', { replace: true });
      }
    );
    return unsub;
  }, [orderId, user, navigate]);

  // If the order left awaiting_payment elsewhere (confirmed in another tab,
  // cancelled by the admin), leave this page instead of showing a dead form.
  useEffect(() => {
    if (!order) return;
    if (order.status === 'payment_submitted') {
      navigate(`/order/${order.orderId}/done`, { replace: true });
    } else if (order.status === 'cancelled' || order.status === 'rejected') {
      navigate('/', { replace: true });
    }
  }, [order, navigate]);

  // Mobile: when the customer returns from the UPI app (tab visible / window
  // focused again) after tapping "PAY WITH UPI APP", ask if they paid.
  useEffect(() => {
    if (!tappedPay) return undefined;
    const onReturn = () => {
      if (document.visibilityState === 'visible') setShowConfirmCard(true);
    };
    const onFocus = () => setShowConfirmCard(true);
    document.addEventListener('visibilitychange', onReturn);
    window.addEventListener('focus', onFocus);
    return () => {
      document.removeEventListener('visibilitychange', onReturn);
      window.removeEventListener('focus', onFocus);
    };
  }, [tappedPay]);

  const total = order?.pricing?.total ?? 0;

  // Build the UPI link + QR (desktop only).
  useEffect(() => {
    if (!order || !activeUpi) return;
    let cancelled = false;
    try {
      const link = buildUpiLink({
        vpa: activeUpi.vpa,
        payeeName: activeUpi.payeeName,
        amount: total,
        orderId: order.orderId,
      });
      if (!mobile) {
        QRCode.toDataURL(link, { width: 220, margin: 1 })
          .then((url) => {
            if (!cancelled) setQrDataUrl(url);
          })
          .catch(() => {
            if (!cancelled) setQrDataUrl('');
          });
      }
    } catch {
      /* UpiNotConfiguredError is already surfaced via `upiError` */
    }
    return () => {
      cancelled = true;
    };
  }, [order, activeUpi, total, mobile]);

  if (order === undefined) return <Spinner label="Loading payment…" />;
  if (order === null) return null;

  function openUpi() {
    if (upiError || !upiLink) return;
    // Open the UPI app and WAIT. We never navigate on our own — the customer
    // confirms below once they have actually paid.
    setTappedPay(true);
    window.location.href = upiLink;
  }

  async function copyVpa() {
    try {
      await navigator.clipboard.writeText(activeUpi?.vpa || '');
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked — the VPA is visible on screen anyway */
    }
  }

  // "I HAVE PAID" → UTR step. "NO, TRY AGAIN" → close card, allow re-tap.
  function openUtrStep() {
    setShowConfirmCard(false);
    setShowUtrStep(true);
  }

  function tryAgain() {
    setShowConfirmCard(false);
    setTappedPay(false);
  }

  async function submitPayment(withUtr) {
    if (busy) return;
    const cleanUtr = withUtr ? utr.trim() : '';
    const err = validatePaymentUtr(cleanUtr);
    if (err) {
      setUtrError(err);
      return;
    }
    setBusy(true);
    setUtrError(null);
    try {
      await confirmPaymentSubmitted({ orderId: order.orderId, utr: cleanUtr || null });
      navigate(`/order/${order.orderId}/done`, { replace: true });
    } catch (e) {
      show(e?.message || 'Could not confirm your payment. Please try again.', 'error');
      setBusy(false);
    }
  }

  async function cancelOrder() {
    if (busy) return;
    setBusy(true);
    try {
      await cancelMyUnpaidOrder({ orderId: order.orderId });
      show('Order cancelled.', 'success');
      navigate('/', { replace: true });
    } catch (e) {
      show(e?.message || 'Could not cancel the order. Please try again.', 'error');
      setBusy(false);
      setConfirmCancel(false);
    }
  }

  return (
    <div className="mx-auto max-w-narrow px-4 pt-6 pb-32">
      <Link to="/cart" className="inline-flex items-center gap-1.5 text-primary font-extrabold text-sm min-h-[44px] hover:underline">
        <IconArrowLeft className="w-4 h-4" /> Back to cart
      </Link>

      {/* Step chips */}
      <div className="flex items-center gap-2.5 mt-4 text-sm font-bold">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-mint text-deep px-4 h-9">
          Details <IconCheck className="w-4 h-4 text-primary" />
        </span>
        <span className="text-muted" aria-hidden="true">→</span>
        <span className="inline-flex items-center rounded-full bg-primary text-white px-4 h-9">Pay</span>
      </div>

      <div className="flex items-start justify-between gap-4 mt-2">
        <div>
          <p className="text-[11px] font-extrabold tracking-[0.2em] text-muted uppercase">Step 2 of 2</p>
          <h1 className="font-display font-extrabold text-[38px] leading-tight text-ink mt-1">Pay securely</h1>
        </div>
        <div className="text-right">
          <p className="font-display font-extrabold text-[30px] text-ink">{rupees(total)}</p>
          <p className="text-muted text-sm">UPI payment</p>
        </div>
      </div>

      <p className="text-muted text-[17px] mt-3 max-w-md">
        Your order is saved. Complete the payment, then confirm below. Your order reaches the kitchen only after you confirm.
      </p>

      {/* Payment card */}
      <section className="bg-white rounded-[40px] shadow-card mt-6 p-6 sm:p-[30px] text-center" aria-label="UPI payment">
        <div className="w-20 h-20 rounded-[20px] bg-mint text-primary grid place-items-center mx-auto" aria-hidden="true">
          <IconBag className="w-9 h-9" />
        </div>
        <h2 className="font-display font-extrabold text-[30px] text-ink mt-4">Pay {rupees(total)}</h2>
        <p className="text-muted text-[18px] mt-2 max-w-md mx-auto">
          Tap the button below. Your phone will open an available UPI app with the exact amount already filled in.
        </p>

        <div className="bg-beige rounded-[24px] p-5 mt-5 text-left text-base max-w-md mx-auto space-y-3">
          <div className="flex justify-between gap-4">
            <span className="text-muted font-semibold">Amount</span>
            <span className="font-bold text-[22px] text-ink">{rupees(total)}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-muted font-semibold">Paying to</span>
            <span className="font-extrabold text-ink text-right">{activeUpi?.payeeName || '—'}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-muted font-semibold">UPI ID</span>
            <span className="font-extrabold text-ink text-right break-all">{activeUpi?.vpa || '—'}</span>
          </div>
        </div>

        {upiError && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-sm font-bold rounded-2xl p-4 mt-4" role="alert">
            {upiError}
          </div>
        )}

        {mobile ? (
          <button
            type="button"
            onClick={openUpi}
            disabled={Boolean(upiError)}
            className="w-full max-w-md mt-5 rounded-[22px] bg-primary text-white font-extrabold text-[20px] sm:text-[22px] h-[70px] px-6 hover:bg-deep transition-colors disabled:opacity-50"
          >
            PAY WITH UPI APP
          </button>
        ) : (
          <button
            type="button"
            onClick={openUtrStep}
            disabled={Boolean(upiError)}
            className="w-full max-w-md mt-5 rounded-[22px] bg-primary text-white font-extrabold text-[20px] sm:text-[22px] h-[70px] px-6 hover:bg-deep transition-colors disabled:opacity-50"
          >
            I HAVE PAID
          </button>
        )}

        <p className="text-muted text-xs mt-4 max-w-md mx-auto">
          Your UPI app will handle the PIN and payment securely. The website never asks for your UPI PIN.
        </p>

        {/* Desktop-only QR + copy */}
        {!mobile && (
          <div className="mt-6 flex flex-col items-center gap-3">
            {qrDataUrl && (
              <>
                <p className="text-xs font-extrabold uppercase tracking-widest text-muted">Scan with any UPI app</p>
                <img src={qrDataUrl} alt="UPI payment QR code" width={220} height={220} className="rounded-2xl border border-hairline" />
              </>
            )}
            <button
              type="button"
              onClick={copyVpa}
              className="rounded-full border-2 border-hairline text-muted font-bold text-xs px-4 py-2.5 min-h-[40px] hover:bg-mint hover:text-primary transition-colors"
            >
              {copied ? 'Copied!' : 'Copy UPI ID'}
            </button>
          </div>
        )}
      </section>

      {/* Mobile: "Did you complete the payment?" card (shown on return from the UPI app) */}
      {mobile && showConfirmCard && !showUtrStep && (
        <section className="bg-white rounded-[28px] shadow-card mt-5 p-6 text-center border-2 border-primary/30" aria-label="Payment confirmation">
          <h2 className="font-display font-extrabold text-[24px] text-ink">Did you complete the payment of {rupees(total)}?</h2>
          <div className="grid gap-3 mt-5">
            <button
              type="button"
              onClick={openUtrStep}
              className="w-full rounded-[18px] bg-primary text-white font-extrabold text-base h-[56px] hover:bg-deep transition-colors"
            >
              YES, I HAVE PAID
            </button>
            <button
              type="button"
              onClick={tryAgain}
              className="w-full rounded-[18px] bg-white border-2 border-hairline text-muted font-extrabold text-base h-[56px] hover:bg-mint transition-colors"
            >
              NO, TRY AGAIN
            </button>
          </div>
        </section>
      )}

      {/* UTR step */}
      {showUtrStep && (
        <section className="bg-white rounded-[28px] shadow-card mt-5 p-6" aria-label="UTR reference">
          <h2 className="font-display font-extrabold text-[22px] text-ink">Almost done</h2>
          <p className="text-muted text-[15px] mt-2">
            Enter the 12-digit UTR / reference number from your payment app (optional but helps us confirm faster).
          </p>
          <label htmlFor="pay-utr" className="block text-xs font-bold text-muted mt-4 mb-1.5">
            UTR / reference number (optional)
          </label>
          <input
            id="pay-utr"
            type="text"
            inputMode="numeric"
            value={utr}
            onChange={(e) => {
              setUtr(e.target.value.replace(/\D/g, '').slice(0, 12));
              setUtrError(null);
            }}
            maxLength={12}
            placeholder="e.g. 415212345678"
            className="w-full min-h-[52px] rounded-2xl border border-hairline bg-cream px-4 text-base font-semibold tracking-wider focus:outline-none focus:ring-2 focus:ring-primary"
          />
          {utrError && (
            <p className="text-red-600 text-xs font-bold mt-1.5" role="alert">
              {utrError}
            </p>
          )}
          <div className="grid grid-cols-2 gap-3 mt-5">
            <button
              type="button"
              onClick={() => submitPayment(false)}
              disabled={busy}
              className="rounded-[18px] bg-white border-2 border-hairline text-muted font-extrabold text-sm h-[54px] hover:bg-mint transition-colors disabled:opacity-50"
            >
              {busy ? '…' : 'SKIP'}
            </button>
            <button
              type="button"
              onClick={() => submitPayment(true)}
              disabled={busy}
              className="rounded-[18px] bg-primary text-white font-extrabold text-sm h-[54px] hover:bg-deep transition-colors disabled:opacity-50"
            >
              {busy ? 'Confirming…' : 'SUBMIT'}
            </button>
          </div>
        </section>
      )}

      {/* Cancel this unpaid order */}
      {!confirmCancel ? (
        <button
          type="button"
          onClick={() => setConfirmCancel(true)}
          className="w-full mt-5 text-muted text-sm font-bold underline hover:text-red-600 min-h-[44px]"
        >
          Cancel this order
        </button>
      ) : (
        <div className="mt-5 rounded-2xl bg-red-50 border border-red-200 p-4 text-center" role="alert">
          <p className="font-bold text-red-700 text-sm">Cancel this order? It will not reach the kitchen.</p>
          <div className="flex gap-3 mt-3">
            <button
              type="button"
              onClick={() => setConfirmCancel(false)}
              className="flex-1 min-h-[48px] rounded-full bg-white border-2 border-hairline font-extrabold text-sm text-muted"
            >
              Keep order
            </button>
            <button
              type="button"
              onClick={cancelOrder}
              disabled={busy}
              className="flex-1 min-h-[48px] rounded-full bg-red-600 text-white font-extrabold text-sm disabled:opacity-50"
            >
              {busy ? 'Cancelling…' : 'Yes, cancel'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

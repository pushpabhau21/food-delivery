// Pay (`/pay/:orderId`) — prepaid only (section 4.5).
//
// The order exists with status `awaiting_payment`. Nothing navigates to Order
// Done automatically: the customer pays in their UPI app, comes back and
// presses I HAVE PAID → a small confirmation dialog → `payment_submitted`.
//
// Two payment routes are always visible, on phones and on desktop:
//   1. PAY WITH UPI APP   — opens the UPI deep link with the amount filled in;
//   2. payee UPI ID + Copy UPI ID + QR code — the fallback for when PhonePe (or
//      any app) declines a non-merchant deep link: the customer types the
//      amount themself, then comes back and presses I HAVE PAID.
//
// There is NO 12-digit UTR step for customers any more. The optional reference
// field appears only when the owner enables settings/store.payments.askForUtr.

import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import QRCode from 'qrcode';
import { useSettings } from '../../context/SettingsContext.jsx';
import { useAuth } from '../../auth/AuthProvider.jsx';
import { rupees } from '../../lib/format.js';
import { buildUpiLink } from '../../lib/upi.js';
import { saveOrShareQr } from '../../lib/saveQr.js';
import { validatePaymentUtr } from '../../lib/validators.js';
import { subscribeOrder, confirmPaymentSubmitted, cancelMyUnpaidOrder } from '../../services/orderService.js';
import { Spinner } from '../../components/Loading.jsx';
import Modal from '../../components/Modal.jsx';
import { IconArrowLeft, IconBag, IconCheck } from '../../components/icons.jsx';
import { useToast } from '../../components/Toast.jsx';

export default function Pay() {
  const { orderId } = useParams();
  const { settings } = useSettings();
  const { user } = useAuth();
  const { show } = useToast();
  const navigate = useNavigate();

  const [order, setOrder] = useState(undefined); // undefined = loading
  const [error, setError] = useState(null);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [savingQr, setSavingQr] = useState(false); // Save QR code button busy
  const [tappedPay, setTappedPay] = useState(false); // the UPI app was opened
  const [confirmOpen, setConfirmOpen] = useState(false); // "Have you completed…?"
  const [utr, setUtr] = useState(''); // only used when the owner enabled askForUtr
  const [utrError, setUtrError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const openedAppRef = useRef(false);

  const activeUpi = useMemo(
    () => (settings?.payments?.upiAccounts || []).find((a) => a.active) || null,
    [settings]
  );
  const askForUtr = Boolean(settings?.payments?.askForUtr);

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
          return;
        }
        setError(null);
        setOrder(o);
      },
      () => setError('Could not load this order.')
    );
    return unsub;
  }, [orderId, user]);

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

  // After the UPI app was opened, ask the customer when they come back to the
  // tab. We never navigate anywhere on our own.
  useEffect(() => {
    if (!tappedPay) return undefined;
    const onReturn = () => {
      if (document.visibilityState === 'visible' && openedAppRef.current) setConfirmOpen(true);
    };
    const onFocus = () => {
      if (openedAppRef.current) setConfirmOpen(true);
    };
    document.addEventListener('visibilitychange', onReturn);
    window.addEventListener('focus', onFocus);
    return () => {
      document.removeEventListener('visibilitychange', onReturn);
      window.removeEventListener('focus', onFocus);
    };
  }, [tappedPay]);

  const total = order?.pricing?.total ?? 0;

  // QR code for the payee — shown on EVERY device as the fallback.
  useEffect(() => {
    if (!order || !activeUpi) return undefined;
    let cancelled = false;
    try {
      const link = buildUpiLink({
        vpa: activeUpi.vpa,
        payeeName: activeUpi.payeeName,
        amount: total,
        orderId: order.orderId,
      });
      QRCode.toDataURL(link, { width: 240, margin: 1 })
        .then((url) => {
          if (!cancelled) setQrDataUrl(url);
        })
        .catch(() => {
          if (!cancelled) setQrDataUrl('');
        });
    } catch {
      /* UpiNotConfiguredError is already surfaced via `upiError` */
    }
    return () => {
      cancelled = true;
    };
  }, [order, activeUpi, total]);

  if (error) {
    return (
      <div className="mx-auto max-w-narrow px-4 pt-10 pb-32 text-center">
        <p className="font-display font-extrabold text-[24px] text-ink">{error}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-5 rounded-full bg-primary text-white font-extrabold text-sm px-7 min-h-[48px] hover:bg-deep"
        >
          Reload page
        </button>
      </div>
    );
  }

  if (order === undefined) return <Spinner label="Loading payment…" />;
  if (order === null) {
    return (
      <div className="mx-auto max-w-narrow px-4 pt-10 pb-32 text-center">
        <p className="font-display font-extrabold text-[24px] text-ink">Order not found.</p>
        <Link to="/orders" className="text-primary font-extrabold mt-3 inline-block">
          ← My orders
        </Link>
      </div>
    );
  }

  function openUpi() {
    if (upiError || !upiLink) return;
    // Open the UPI app and WAIT. The customer confirms below once they paid.
    openedAppRef.current = true;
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

  // Save QR code: build a BIG plain-black-on-white PNG from the SAME UPI link
  // as the QR above (amount + order ID pre-filled), lazily on press, then
  // share it (iPhone → "Save Image") or download it.
  async function saveQrCode() {
    if (savingQr) return;
    setSavingQr(true);
    try {
      const link = buildUpiLink({
        vpa: activeUpi.vpa,
        payeeName: activeUpi.payeeName,
        amount: total,
        orderId: order.orderId,
      });
      const bigQrDataUrl = await QRCode.toDataURL(link, {
        width: 720,
        margin: 4,
        errorCorrectionLevel: 'M',
        color: { dark: '#000000', light: '#FFFFFF' },
      });
      const result = await saveOrShareQr(bigQrDataUrl, `DHK-${order.orderId}-payment-QR.png`);
      if (result !== 'cancelled') {
        show('QR code saved. Open your UPI app and scan it from Gallery.', 'success');
      }
    } catch {
      show('Could not save the QR code. Please take a screenshot of the QR instead.', 'error');
    } finally {
      setSavingQr(false);
    }
  }

  function openConfirm() {
    setUtrError(null);
    setConfirmOpen(true);
  }

  async function confirmPaid() {
    if (busy) return;
    const cleanUtr = utr.trim();
    if (askForUtr && cleanUtr) {
      const err = validatePaymentUtr(cleanUtr);
      if (err) {
        setUtrError(err);
        return;
      }
    }
    setBusy(true);
    setUtrError(null);
    try {
      // No UTR is collected by default. The order moves to payment_submitted
      // and the customer lands on the "waiting for verification" screen.
      await confirmPaymentSubmitted({ orderId: order.orderId, utr: askForUtr && cleanUtr ? cleanUtr : null });
      setConfirmOpen(false);
      navigate(`/order/${order.orderId}/done`, { replace: true });
    } catch (e) {
      show(e?.message || 'Could not confirm your payment. Please try again.', 'error', e?.code ? `Error code: ${e.code} · step: payment` : null);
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
        Your order is saved. Complete the payment, then press I HAVE PAID below. Your order reaches the kitchen only
        after the restaurant verifies your payment.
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

        {/* 1. Deep link — on phones AND desktop */}
        <button
          type="button"
          onClick={openUpi}
          disabled={Boolean(upiError)}
          className="w-full max-w-md mt-5 rounded-[22px] bg-primary text-white font-extrabold text-[20px] sm:text-[22px] h-[70px] px-6 hover:bg-deep transition-colors disabled:opacity-50"
        >
          PAY WITH UPI APP
        </button>

        {/* 2. Always-visible fallback: UPI ID + copy, QR, and plain instructions */}
        <div className="mt-6 flex flex-col items-center gap-3 max-w-md mx-auto">
          <div className="w-full rounded-[20px] border border-hairline bg-cream px-4 py-3">
            <p className="text-[11px] font-extrabold uppercase tracking-widest text-muted text-left">Payee UPI ID</p>
            <div className="flex items-center justify-between gap-3 mt-1">
              <p className="font-extrabold text-ink break-all text-left">{activeUpi?.vpa || '—'}</p>
              <button
                type="button"
                onClick={copyVpa}
                className="shrink-0 rounded-full bg-primary text-white font-extrabold text-xs px-4 min-h-[40px] hover:bg-deep transition-colors"
              >
                {copied ? 'Copied!' : 'Copy UPI ID'}
              </button>
            </div>
          </div>

          {qrDataUrl && (
            <>
              <p className="text-xs font-extrabold uppercase tracking-widest text-muted">Scan with any UPI app</p>
              <img
                src={qrDataUrl}
                alt="UPI payment QR code"
                width={240}
                height={240}
                className="rounded-2xl border border-hairline bg-white p-2"
              />
              <button
                type="button"
                onClick={saveQrCode}
                disabled={savingQr}
                aria-label="Save payment QR code"
                className="w-full rounded-full bg-primary text-white font-extrabold text-sm px-4 min-h-[48px] hover:bg-deep transition-colors disabled:opacity-50"
              >
                Save QR code
              </button>
            </>
          )}

          <div className="text-muted text-sm text-left bg-amber-50 border border-amber-200 rounded-2xl p-4">
            <p>
              <strong className="text-ink">Pay by scanning this QR code</strong>
            </p>
            <ol className="list-decimal ml-4 mt-2 space-y-1.5">
              <li>
                Tap <strong className="text-ink">&quot;Save QR code&quot;</strong> above (or take a screenshot of the QR).
              </li>
              <li>Open PhonePe, Google Pay or Paytm and tap Scan, then choose the saved image from your Gallery.</li>
              <li>
                The amount <strong className="text-ink">{rupees(total)}</strong> and your order ID{' '}
                <strong className="text-ink">{order?.orderId}</strong> are already filled in. Just confirm and pay.
              </li>
              <li>Come back to this page and press I HAVE PAID.</li>
            </ol>
            <p className="text-xs mt-2">
              No QR option in your app? Copy the UPI ID above and pay <strong className="text-ink">{rupees(total)}</strong> manually.
            </p>
          </div>
        </div>

        {/* 3. Manual confirmation */}
        <button
          type="button"
          onClick={openConfirm}
          disabled={busy}
          className="w-full max-w-md mt-5 rounded-[22px] bg-white border-2 border-primary text-primary font-extrabold text-[18px] sm:text-[20px] h-[62px] px-6 hover:bg-mint transition-colors disabled:opacity-50"
        >
          I HAVE PAID
        </button>

        <p className="text-muted text-xs mt-4 max-w-md mx-auto">
          Your UPI app will handle the PIN and payment securely. The website never asks for your UPI PIN.
        </p>
      </section>

      {/* Confirmation dialog (replaces the old UTR step) */}
      <Modal open={confirmOpen} onClose={() => (busy ? null : setConfirmOpen(false))} title="Did you complete the payment?">
        <p className="text-[17px] text-ink font-semibold">
          Have you completed the payment of <strong>{rupees(total)}</strong>?
        </p>
        <p className="text-sm text-muted mt-2">
          The restaurant will check the payment and confirm your order. This usually takes a few minutes.
        </p>

        {/* Optional reference — only when the owner enabled askForUtr */}
        {askForUtr && (
          <div className="mt-4">
            <label htmlFor="pay-utr" className="block text-xs font-bold text-muted mb-1.5">
              UPI reference number (optional)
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
              className="w-full min-h-[48px] rounded-2xl border border-hairline bg-cream px-4 text-base font-semibold tracking-wider focus:outline-none focus:ring-2 focus:ring-primary"
            />
            {utrError && (
              <p className="text-red-600 text-xs font-bold mt-1.5" role="alert">
                {utrError}
              </p>
            )}
          </div>
        )}

        <div className="grid gap-3 mt-5">
          <button
            type="button"
            onClick={confirmPaid}
            disabled={busy}
            className="w-full rounded-[18px] bg-primary text-white font-extrabold text-base h-[56px] hover:bg-deep transition-colors disabled:opacity-50"
          >
            {busy ? 'Sending…' : 'Yes, I have paid'}
          </button>
          <button
            type="button"
            onClick={() => setConfirmOpen(false)}
            disabled={busy}
            className="w-full rounded-[18px] bg-white border-2 border-hairline text-muted font-extrabold text-base h-[56px] hover:bg-mint transition-colors disabled:opacity-50"
          >
            No, go back
          </button>
        </div>
      </Modal>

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

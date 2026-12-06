// Pay (`/pay/:orderId`) — prepaid only (section 4.5).
// The order document already exists with status `payment_submitted`.
// Opens the UPI deep link, then navigates to Order Done.
// Desktop also shows a QR code of the same link + "Copy UPI ID".

import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import QRCode from 'qrcode';
import { useSettings } from '../../context/SettingsContext.jsx';
import { useAuth } from '../../auth/AuthProvider.jsx';
import { rupees } from '../../lib/format.js';
import { buildUpiLink } from '../../lib/upi.js';
import { subscribeOrder } from '../../services/orderService.js';
import { Spinner } from '../../components/Loading.jsx';
import { IconArrowLeft, IconBag, IconCheck } from '../../components/icons.jsx';

function isMobileDevice() {
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
}

export default function Pay() {
  const { orderId } = useParams();
  const { settings } = useSettings();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [order, setOrder] = useState(undefined); // undefined = loading
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copied, setCopied] = useState(false);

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
      if (!isMobileDevice()) {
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
  }, [order, activeUpi, total]);

  if (order === undefined) return <Spinner label="Loading payment…" />;
  if (order === null) return null;

  function openUpi() {
    if (upiError || !upiLink) return;
    // Open the UPI app, then continue to Order Done regardless of the result
    // (some desktops / browsers cannot handle upi:// — the QR covers them).
    window.location.href = upiLink;
    window.setTimeout(() => navigate(`/order/${order.orderId}/done`, { replace: true }), 600);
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

        <button
          type="button"
          onClick={openUpi}
          disabled={Boolean(upiError)}
          className="w-full max-w-md mt-5 rounded-[22px] bg-primary text-white font-extrabold text-[20px] sm:text-[22px] h-[70px] px-6 hover:bg-deep transition-colors disabled:opacity-50"
        >
          PROCEED TO PAY {rupees(total)} →
        </button>

        <p className="text-muted text-xs mt-4 max-w-md mx-auto">
          Your UPI app will handle the PIN and payment securely. The website never asks for your UPI PIN.
        </p>

        {/* Desktop-only QR + copy */}
        {!isMobileDevice() && (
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

      <button
        type="button"
        onClick={() => navigate(`/order/${order.orderId}/done`, { replace: true })}
        className="w-full mt-5 rounded-full bg-white border-2 border-hairline text-muted font-extrabold text-sm min-h-[48px] hover:bg-mint hover:text-primary transition-colors"
      >
        I have paid — continue
      </button>
    </div>
  );
}

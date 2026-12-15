// Order done (`/order/:orderId/done`) — section 4.6, reworked for the live site.
//
// The screen NEVER congratulates before the restaurant has checked the money.
// It subscribes to the order and switches by itself:
//
//   awaiting_payment   → "WAITING FOR YOUR PAYMENT" (+ Pay now)
//   payment_submitted  → amber clock, "WAITING FOR PAYMENT VERIFICATION"
//   confirmed …        → green tick, "ORDER CONFIRMED" + ETA
//   rejected           → red, "PAYMENT NOT RECEIVED" + the admin's reason
//   placed (COD)       → "ORDER PLACED" — waiting for confirmation
//   cancelled          → "ORDER CANCELLED"
//
// The 12-digit UTR field is gone for customers; it only appears when the owner
// switches settings/store.payments.askForUtr on (it is optional even then).

import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useSettings } from '../../context/SettingsContext.jsx';
import { useAuth } from '../../auth/AuthProvider.jsx';
import { rupees } from '../../lib/format.js';
import { buildWhatsAppLink, buildOrderMessage } from '../../lib/whatsapp.js';
import { subscribeOrder, submitUtr } from '../../services/orderService.js';
import { validateUtr } from '../../lib/validators.js';
import { orderDoneScreen } from '../../lib/orderScreens.js';
import { Spinner } from '../../components/Loading.jsx';
import { IconCopy, IconWhatsApp, IconCheck, IconClock } from '../../components/icons.jsx';
import { useToast } from '../../components/Toast.jsx';

const ACTIVE_STATUSES = ['confirmed', 'preparing', 'out_for_delivery', 'delivered'];

export default function OrderDone() {
  const { orderId } = useParams();
  const { settings } = useSettings();
  const { user } = useAuth();
  const { show } = useToast();
  const navigate = useNavigate();

  const [order, setOrder] = useState(undefined);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);
  const [utr, setUtr] = useState('');
  const [utrSaved, setUtrSaved] = useState(false);
  const [utrBusy, setUtrBusy] = useState(false);
  const [utrError, setUtrError] = useState(null);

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
        if (o.payment?.utr) setUtrSaved(true);
      },
      () => {
        // Keep the page alive with an explanation instead of going blank.
        setError('Could not load your order.');
      }
    );
    return unsub;
  }, [orderId, user]);

  if (error) {
    return (
      <div className="mx-auto max-w-narrow px-4 pt-10 pb-32 text-center">
        <p className="font-display font-extrabold text-[24px] text-ink">{error}</p>
        <p className="text-muted text-sm mt-2">Check your internet connection, then reload this page.</p>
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

  if (order === undefined) return <Spinner label="Loading your order…" />;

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

  const status = order.status;
  const isCod = order.payment?.method === 'cod';
  const askUtr = Boolean(settings?.payments?.askForUtr) && !isCod && !order.payment?.utr;
  const waLink = buildWhatsAppLink(settings?.contact?.whatsappNumber, buildOrderMessage(order));
  const eta = settings?.eta || '30–40 mins';

  // The whole screen (icon, overline, heading, text) is derived from the status
  // by a pure, unit-tested helper (src/lib/orderScreens.js).
  const copy = orderDoneScreen(status, { eta, rejectReason: order.rejectReason });
  const screen = { ...copy, icon: copy.icon === 'check' ? <IconCheck className="w-14 h-14" /> : <IconClock className="w-14 h-14" /> };

  const TONES = {
    green: { bubble: 'bg-mint text-primary', overline: 'text-primary' },
    amber: { bubble: 'bg-amber-100 text-amber-700', overline: 'text-amber-700' },
    red: { bubble: 'bg-red-100 text-red-700', overline: 'text-red-700' },
  };
  const tone = TONES[screen.tone];

  async function copyId() {
    try {
      await navigator.clipboard.writeText(order.orderId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* ignore */
    }
  }

  async function saveUtr() {
    const err = validateUtr(utr);
    if (err) {
      setUtrError(err);
      return;
    }
    setUtrBusy(true);
    setUtrError(null);
    try {
      await submitUtr(order.orderId, utr.trim());
      setUtrSaved(true);
      show('Reference saved.', 'success');
    } catch (e) {
      setUtrError(e?.message || 'Could not save the reference. Please try again.');
    } finally {
      setUtrBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-narrow px-4 pt-8 pb-32 text-center">
      {/* Status icon — a clock while we wait, a tick only after the admin confirms */}
      <div className={`w-[120px] h-[120px] rounded-full grid place-items-center mx-auto ${tone.bubble}`}>
        {screen.icon}
      </div>
      <p className={`font-bold tracking-[0.25em] text-[13px] uppercase mt-6 ${tone.overline}`}>{screen.overline}</p>
      <h1 className="font-display font-extrabold text-[34px] sm:text-[40px] leading-[1.1] text-deep mt-2">
        {screen.heading}
      </h1>
      <p className="text-muted text-[18px] mt-3 max-w-md mx-auto">{screen.text}</p>

      {/* Dashed order card */}
      <section
        className="border-2 border-dashed border-[#7CB99A] bg-white rounded-[32px] p-[26px] mt-7 text-left shadow-card"
        aria-label="Order details"
      >
        <p className="text-[11px] font-extrabold tracking-[0.2em] text-muted uppercase">Order ID</p>
        <div className="flex items-center gap-3 mt-1">
          <h2 className="font-display font-extrabold text-[28px] sm:text-[32px] text-ink break-all">{order.orderId}</h2>
          <button
            type="button"
            onClick={copyId}
            aria-label="Copy order ID"
            className="w-[46px] h-[46px] rounded-[14px] bg-mint text-primary grid place-items-center hover:bg-primary hover:text-white transition-colors shrink-0"
          >
            <IconCopy />
          </button>
          {copied && <span className="text-primary text-xs font-bold">Copied!</span>}
        </div>

        <div className="border-t border-hairline mt-4 pt-4 space-y-2 text-sm">
          <p className="text-ink font-semibold">
            {order.customer.name} · {order.customer.phone}
          </p>
          {order.customer.altPhone ? (
            <p className="text-muted">Alternate: {order.customer.altPhone}</p>
          ) : null}
          <p className="text-muted">
            {[order.customer.address, order.customer.landmark, order.customer.location, order.customer.pincode]
              .filter(Boolean)
              .join(', ')}
          </p>
          {!isCod && (
            <p className="text-muted">
              Reference: {order.payment?.utr ? order.payment.utr : 'not provided'}
            </p>
          )}
          <p className="text-muted">ETA: {eta}</p>
          <p className="font-display font-extrabold text-xl text-ink pt-1">Total: {rupees(order.pricing.total)}</p>
        </div>

        {/* Optional reference field — ONLY when the owner turned askForUtr on */}
        {askUtr && (
          <div className="border-t border-hairline mt-4 pt-4">
            <label htmlFor="utr-input" className="block text-xs font-bold text-muted mb-1.5">
              UPI reference number (optional)
            </label>
            <div className="flex gap-2">
              <input
                id="utr-input"
                type="text"
                value={utr}
                onChange={(e) => {
                  setUtr(e.target.value);
                  setUtrError(null);
                }}
                maxLength={30}
                placeholder="e.g. 415212345678"
                className="flex-1 min-h-[46px] rounded-2xl border border-hairline bg-cream px-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              />
              <button
                type="button"
                onClick={saveUtr}
                disabled={utrBusy || !utr.trim()}
                className="rounded-2xl bg-primary text-white font-extrabold text-sm px-5 min-h-[46px] disabled:opacity-50"
              >
                {utrBusy ? '…' : 'Save'}
              </button>
            </div>
            {utrError && (
              <p className="text-red-600 text-xs font-bold mt-1.5" role="alert">
                {utrError}
              </p>
            )}
            {utrSaved && <p className="text-primary text-xs font-bold mt-2">Reference saved.</p>}
          </div>
        )}
      </section>

      {/* Actions */}
      <div className="mt-7 grid gap-3 sm:grid-cols-2">
        {status === 'awaiting_payment' ? (
          <button
            type="button"
            onClick={() => navigate(`/pay/${order.orderId}`)}
            className="w-full rounded-[16px] bg-primary text-white font-extrabold text-sm uppercase tracking-wide h-14 hover:bg-deep transition-colors"
          >
            Pay now
          </button>
        ) : (
          <button
            type="button"
            onClick={() => navigate(`/orders/${order.orderId}`)}
            className="w-full rounded-[16px] bg-primary text-white font-extrabold text-sm uppercase tracking-wide h-14 hover:bg-deep transition-colors"
          >
            Track Order
          </button>
        )}
        {status === 'rejected' ? (
          <a
            href={waLink}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full rounded-[16px] border-[1.5px] border-primary text-primary font-extrabold text-sm uppercase tracking-wide h-14 px-4 inline-flex items-center justify-center gap-2 hover:bg-mint transition-colors"
          >
            <IconWhatsApp className="w-5 h-5" /> Contact us
          </a>
        ) : (
          <a
            href={waLink}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full rounded-[16px] border-[1.5px] border-primary text-primary font-extrabold text-sm uppercase tracking-wide h-14 px-4 inline-flex items-center justify-center gap-2 hover:bg-mint transition-colors"
          >
            <IconWhatsApp className="w-5 h-5" /> Send order on WhatsApp
          </a>
        )}
        <Link
          to="/"
          className="w-full sm:col-span-2 rounded-[16px] bg-white border border-hairline text-ink font-extrabold text-sm uppercase tracking-wide h-14 px-6 inline-flex items-center justify-center hover:bg-mint transition-colors"
        >
          Back to Menu
        </Link>
      </div>
    </div>
  );
}

// Order done (`/order/:orderId/done`) — section 4.6.
// Congratulates the customer, shows the dashed order card, TRACK ORDER /
// SEND ORDER ON WHATSAPP / BACK TO HOME, and the optional UTR field.

import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useSettings } from '../../context/SettingsContext.jsx';
import { useAuth } from '../../auth/AuthProvider.jsx';
import { rupees } from '../../lib/format.js';
import { buildWhatsAppLink, buildOrderMessage } from '../../lib/whatsapp.js';
import { subscribeOrder, submitUtr } from '../../services/orderService.js';
import { validateUtr } from '../../lib/validators.js';
import { Spinner } from '../../components/Loading.jsx';
import { IconCopy, IconWhatsApp, IconCheck } from '../../components/icons.jsx';
import { useToast } from '../../components/Toast.jsx';

export default function OrderDone() {
  const { orderId } = useParams();
  const { settings } = useSettings();
  const { user } = useAuth();
  const { show } = useToast();
  const navigate = useNavigate();

  const [order, setOrder] = useState(undefined);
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
          navigate('/', { replace: true });
          return;
        }
        setOrder(o);
        if (o.payment?.utr) setUtrSaved(true);
      },
      () => {
        setOrder(null);
        navigate('/', { replace: true });
      }
    );
    return unsub;
  }, [orderId, user, navigate]);

  if (order === undefined) return <Spinner label="Loading your order…" />;
  if (order === null) return null;

  const isCod = order.payment?.method === 'cod';
  const askUtr = Boolean(settings?.payments?.askForUtr) && !isCod && !order.payment?.utr;
  const waLink = buildWhatsAppLink(settings?.contact?.whatsappNumber, buildOrderMessage(order));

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
      show('UTR submitted.', 'success');
    } catch (e) {
      setUtrError(e?.message || 'Could not save UTR. Please try again.');
    } finally {
      setUtrBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-narrow px-4 pt-8 pb-32 text-center">
      {/* Celebration */}
      <div className="w-[120px] h-[120px] rounded-full bg-mint text-primary grid place-items-center mx-auto">
        <IconCheck className="w-14 h-14" />
      </div>
      <p className="text-primary font-bold tracking-[0.25em] text-[15px] uppercase mt-6">Congratulations!</p>
      <h1 className="font-display font-extrabold text-[42px] leading-tight text-deep mt-2">ORDER DONE</h1>
      <p className="text-muted text-[18px] mt-3 max-w-md mx-auto">
        {isCod
          ? 'Your order has been placed. The restaurant will confirm it shortly.'
          : 'Payment app opened with the exact amount. After payment, return here if WhatsApp does not open automatically and send your order to the restaurant.'}
      </p>

      {/* Dashed order card */}
      <section className="border-2 border-dashed border-[#7CB99A] bg-white rounded-[32px] p-[26px] mt-7 text-left shadow-card" aria-label="Order details">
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
          <p className="text-muted">
            {[order.customer.address, order.customer.landmark, order.customer.location, order.customer.pincode]
              .filter(Boolean)
              .join(', ')}
          </p>
          <p className="text-muted">
            UTR: {order.payment?.utr ? order.payment.utr : 'UPI Intent'}
          </p>
          <p className="text-muted">ETA: {settings?.eta || '30–40 mins'}</p>
          <p className="font-display font-extrabold text-xl text-ink pt-1">Total: {rupees(order.pricing.total)}</p>
        </div>

        {/* Optional UTR (only when enabled and not yet submitted) */}
        {askUtr && (
          <div className="border-t border-hairline mt-4 pt-4">
            <label htmlFor="utr-input" className="block text-xs font-bold text-muted mb-1.5">
              UPI reference / UTR (optional)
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
                {utrBusy ? '…' : 'Submit'}
              </button>
            </div>
            {utrError && (
              <p className="text-red-600 text-xs font-bold mt-1.5" role="alert">
                {utrError}
              </p>
            )}
          </div>
        )}
        {utrSaved && !askUtr && order.payment?.utr && (
          <p className="text-primary text-xs font-bold mt-3">UTR: {order.payment.utr}</p>
        )}
      </section>

      {/* Actions */}
      <div className="mt-7 grid gap-3 sm:grid-cols-3 max-w-narrow mx-auto">
        <button
          type="button"
          onClick={() => navigate(`/orders/${order.orderId}`)}
          className="w-full rounded-[16px] bg-primary text-white font-extrabold text-sm uppercase tracking-wide h-14 hover:bg-deep transition-colors"
        >
          Track Order
        </button>
        <a
          href={waLink}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full rounded-[16px] border-[1.5px] border-primary text-primary font-extrabold text-sm uppercase tracking-wide h-14 px-4 inline-flex items-center justify-center gap-2 hover:bg-mint transition-colors"
        >
          <IconWhatsApp className="w-5 h-5" /> Send order on WhatsApp
        </a>
        <Link
          to="/"
          className="w-full rounded-[16px] bg-white border border-hairline text-ink font-extrabold text-sm uppercase tracking-wide h-14 px-6 inline-flex items-center justify-center hover:bg-mint transition-colors"
        >
          Back to home
        </Link>
      </div>
    </div>
  );
}

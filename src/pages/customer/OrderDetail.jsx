// Order detail (`/orders/:orderId`) — vertical five-step timeline that
// updates in real time via onSnapshot (section 4.7).

import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useSettings } from '../../context/SettingsContext.jsx';
import { useAuth } from '../../auth/AuthProvider.jsx';
import Modal from '../../components/Modal.jsx';
import StatusChip from '../../components/StatusChip.jsx';
import { Spinner } from '../../components/Loading.jsx';
import { IconArrowLeft, IconWhatsApp } from '../../components/icons.jsx';
import { buildWhatsAppLink } from '../../lib/whatsapp.js';
import { rupees, timelineTime } from '../../lib/format.js';
import { subscribeOrder, cancelMyUnpaidOrder } from '../../services/orderService.js';
import { TIMELINE_STEPS, TIMELINE_STEPS_COD, STATUS_LABELS } from '../../config/constants.js';
import { useToast } from '../../components/Toast.jsx';

export default function OrderDetail() {
  const { orderId } = useParams();
  const { settings } = useSettings();
  const { user } = useAuth();
  const { show } = useToast();
  const navigate = useNavigate();
  const [order, setOrder] = useState(undefined);
  const [error, setError] = useState(null);
  const [retryTick, setRetryTick] = useState(0);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelBusy, setCancelBusy] = useState(false);

  useEffect(() => {
    setError(null);
    const unsub = subscribeOrder(
      orderId,
      (o) => {
        setError(null);
        setOrder(o && (!user || o.uid === user.uid) ? o : null);
      },
      () => {
        setError('Could not load this order.');
        setOrder(undefined);
      }
    );
    return unsub;
  }, [orderId, user, retryTick]);
    async function cancelUnpaid() {
    if (cancelBusy) return;
    setCancelBusy(true);
    try {
      await cancelMyUnpaidOrder({ orderId: order.orderId });
      show('Order cancelled.', 'success');
      setCancelOpen(false);
    } catch (err) {
      show(err?.message || 'Could not cancel the order.', 'error');
    } finally {
      setCancelBusy(false);
    }
  }
  if (error) {
    return (
      <div className="mx-auto max-w-narrow px-4 pt-10 pb-32 text-center">
        <p className="font-display font-extrabold text-[24px] text-ink">{error}</p>
        <p className="text-muted text-sm mt-2">Check your internet connection and try again.</p>
        <button
          type="button"
          onClick={() => setRetryTick((n) => n + 1)}
          className="mt-5 rounded-full bg-primary text-white font-extrabold text-sm px-7 min-h-[48px] hover:bg-deep"
        >
          Retry
        </button>
      </div>
    );
  }

  if (order === undefined) return <Spinner label="Loading order…" />;
  if (order === null) {
    return (
      <div className="mx-auto max-w-narrow px-4 pt-8 pb-32 text-center">
        <p className="font-bold text-muted">Order not found.</p>
        <Link to="/orders" className="text-primary font-extrabold mt-3 inline-block">
          ← My orders
        </Link>
      </div>
    );
  }
  const isUnpaid = order.status === 'awaiting_payment';
  const isVerifying = order.status === 'payment_submitted';
  const waLink = buildWhatsAppLink(settings?.contact?.whatsappNumber, `Hello, about order ${order.orderId}`);
  const isCancelled = order.status === 'cancelled' || order.status === 'rejected';
  const isCod = order.payment?.method === 'cod';
  const steps = isCod ? TIMELINE_STEPS_COD : TIMELINE_STEPS;

  // Find the history entry for each step.
  const history = order.statusHistory || [];
  const currentIndex = steps.findIndex((s) => s.status === order.status);

  return (
    <div className="mx-auto max-w-sheet px-4 pt-6 pb-32">
      <Link to="/orders" className="inline-flex items-center gap-1.5 text-primary font-extrabold text-sm min-h-[44px] hover:underline">
        <IconArrowLeft className="w-4 h-4" /> My orders
      </Link>

      {/* Order ID card */}
      <section className="bg-white rounded-[32px] shadow-card p-[22px] mt-3" aria-label="Order ID">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-extrabold tracking-[0.2em] text-muted uppercase">Order ID</p>
            <h1 className="font-display font-extrabold text-[28px] text-ink mt-1 break-all">{order.orderId}</h1>
          </div>
          <StatusChip status={order.status} className="mt-1" />
        </div>

        {isCancelled ? (
          <div className="mt-5 rounded-2xl bg-red-50 border border-red-200 p-4" role="alert">
            <p className="font-extrabold text-red-700">
              {order.status === 'rejected' ? 'Payment not received' : 'Order cancelled'}
            </p>
            {order.rejectReason && <p className="text-red-600 text-sm mt-1">{order.rejectReason}</p>}
            {order.status === 'rejected' && (
              <a
                href={waLink}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex items-center gap-2 rounded-[14px] bg-primary text-white font-extrabold text-xs uppercase tracking-wide px-4 h-[44px] hover:bg-deep"
              >
                <IconWhatsApp className="w-4 h-4" /> Contact us
              </a>
            )}
          </div>
        ) : (
          /* Timeline */
          <ol className="mt-6 relative" aria-label="Order progress">
            {steps.map((step, i) => {
              const entry = history.find((h) => h.status === step.status);
              // Completed or current step = index <= currentIndex
              const done = i <= currentIndex;
              // Payment not verified yet → amber, never green.
              const pendingStep = done && i === currentIndex && (isUnpaid || isVerifying);
              const pastStep = done && i < currentIndex;
              const isLast = i === steps.length - 1;
              const time = done && entry ? entry.at : null;
              return (
                <li key={step.status} className="relative flex gap-4 pb-6 last:pb-0">
                  {!isLast && (
                    <span
                      className={`absolute left-[15px] top-8 bottom-0 w-0.5 ${
                      i < currentIndex ? 'bg-primary' : 'bg-hairline'
                    }`}
                      aria-hidden="true"
                    />
                  )}
                  <span
                    className={`relative z-10 w-8 h-8 rounded-full grid place-items-center shrink-0 ring-4 ${
                      pendingStep
                        ? 'bg-amber-500 ring-amber-100'
                        : pastStep || (done && !pendingStep)
                          ? 'bg-primary ring-transparent'
                          : 'bg-hairline ring-transparent'
                    }`}
                    aria-hidden="true"
                  >
                    {done ? (
                      <span className="w-2.5 h-2.5 rounded-full bg-white" />
                    ) : (
                      <span className="w-2.5 h-2.5 rounded-full bg-muted/50" />
                    )}
                  </span>
                  <div className="-mt-0.5 min-w-0">
                    <p
                      className={`text-[20px] leading-snug ${
                        pendingStep
                          ? 'font-extrabold text-amber-700'
                          : i === currentIndex
                            ? 'font-semibold text-primary'
                            : done
                              ? 'font-semibold text-ink'
                              : 'font-medium text-ink'
                      }`}
                    >
                      {STATUS_LABELS[step.status] || step.status}
                    </p>
                    {done ? (
                      <>
                        {time && <p className="text-muted text-base mt-0.5">{timelineTime(time)}</p>}
                        <p className="text-muted text-[15px] mt-0.5">{step.description}</p>
                      </>
                    ) : (
                      <p className="text-muted text-[15px] mt-0.5">Upcoming</p>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {/* Unpaid actions: pay now or cancel (never a success state) */}
      {isUnpaid && (
        <div className="flex gap-3 mt-4">
          <button
            type="button"
            onClick={() => navigate(`/pay/${order.orderId}`)}
            className="flex-1 rounded-[18px] bg-primary text-white font-extrabold text-sm uppercase tracking-wide h-[52px] hover:bg-deep transition-colors"
          >
            Pay Now
          </button>
          <button
            type="button"
            onClick={() => setCancelOpen(true)}
            className="w-[124px] rounded-[18px] bg-white border border-red-300 text-red-600 font-extrabold text-sm uppercase tracking-wide h-[52px] hover:bg-red-50 transition-colors"
          >
            Cancel
          </button>
        </div>
      )}
            <Modal open={cancelOpen} onClose={() => setCancelOpen(false)} title="Cancel this order?">
        <p className="text-sm text-muted">
          Order <strong className="text-ink">{order.orderId}</strong> has not been paid yet. Cancel it?
        </p>
        <div className="flex gap-3 mt-5">
          <button
            type="button"
            onClick={() => setCancelOpen(false)}
            className="flex-1 min-h-[48px] rounded-full border-2 border-hairline font-extrabold text-sm text-muted"
          >
            No, keep it
          </button>
          <button
            type="button"
            onClick={cancelUnpaid}
            disabled={cancelBusy}
            className="flex-1 min-h-[48px] rounded-full bg-red-600 text-white font-extrabold text-sm disabled:opacity-50"
          >
            {cancelBusy ? 'Cancelling…' : 'Yes, cancel'}
          </button>
        </div>
      </Modal>
      {/* Items card */}
      <section className="bg-white rounded-[28px] shadow-card p-[22px] mt-4" aria-label="Items">
        <h2 className="font-display font-extrabold text-[22px] text-ink">Items</h2>
        <ul className="mt-3 divide-y divide-hairline">
          {(order.items || []).map((it) => (
            <li key={it.itemId} className="flex items-center justify-between gap-3 py-3 text-sm">
              <span className="font-bold uppercase tracking-wide text-ink">
                {it.name} <span className="text-muted normal-case font-semibold">× {it.qty}</span>
              </span>
              <span className="font-extrabold text-ink">{rupees(it.price * it.qty)}</span>
            </li>
          ))}
        </ul>
        <div className="border-t border-hairline mt-1 pt-3 flex items-center justify-between">
          <span className="font-extrabold text-ink uppercase text-sm tracking-wide">Total</span>
          <span className="font-display font-extrabold text-[22px] text-ink">{rupees(order.pricing.total)}</span>
        </div>
        <p className="text-muted text-sm mt-3">
          {[order.customer.address, order.customer.landmark, order.customer.location, order.customer.pincode]
            .filter(Boolean)
            .join(', ')}
        </p>
        <p className="text-muted text-xs mt-1">ETA: {settings?.eta || '30–40 mins'}</p>
      </section>
    </div>
  );
}

// Admin order detail (section 7.3) — customer card, items, price breakdown,
// payment info, integrity check, status actions with confirm dialogs,
// WhatsApp notify, print bill and internal notes.

import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useSettings } from '../../context/SettingsContext.jsx';
import { useMenu } from '../../context/MenuContext.jsx';
import { useAdmin } from '../../admin/AdminGuard.jsx';
import { useToast } from '../../components/Toast.jsx';
import Modal from '../../components/Modal.jsx';
import StatusChip from '../../components/StatusChip.jsx';
import { Spinner } from '../../components/Loading.jsx';
import PrintBill from '../../admin/PrintBill.jsx';
import { IconArrowLeft, IconPhone, IconWhatsApp, IconPrint, IconCheck } from '../../components/icons.jsx';
import { rupees, dateTime, timelineTime } from '../../lib/format.js';
import { calculateTotals } from '../../lib/pricing.js';
import { buildWhatsAppLink, buildStatusMessage } from '../../lib/whatsapp.js';
import { subscribeOrder, updateOrderStatus, updateOrderNote } from '../../services/orderService.js';
import { logAdminAction } from '../../services/adminService.js';
import { ALLOWED_TRANSITIONS, STATUS_LABELS, STATUS_CHIPS } from '../../config/constants.js';

export default function OrderDetail() {
  const { orderId } = useParams();
  const { settings } = useSettings();
  const { menu } = useMenu();
  const { admin } = useAdmin();
  const { show } = useToast();

  const [order, setOrder] = useState(undefined);
  const [confirm, setConfirm] = useState(null); // { to, label, needsReason? }
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [printOpen, setPrintOpen] = useState(false);
  const [showWhatsapp, setShowWhatsapp] = useState(false);

  useEffect(() => {
    const unsub = subscribeOrder(orderId, setOrder, () => setOrder(null));
    return unsub;
  }, [orderId]);

  // ---- Integrity check (7.3) --------------------------------------------
  const integrity = useMemo(() => {
    if (!order || !settings) return null;
    const problems = [];

    // Recompute from the order's own item snapshot with CURRENT settings.
    const recomputed = calculateTotals({
      items: (order.items || []).map((i) => ({ price: i.price, qty: i.qty })),
      settings,
      coupon: null, // claimed discount is checked below
      pincode: order.customer?.pincode,
    });

    const claimed = order.pricing || {};
    const arithmetic =
      Number(claimed.itemTotal) - Number(claimed.discount) + Number(claimed.gst) + Number(claimed.packaging) + Number(claimed.delivery);
    if (arithmetic !== Number(claimed.total)) {
      problems.push(`Stored breakdown does not add up (adds to ₹${arithmetic}, stored total ₹${claimed.total}).`);
    }
    if (recomputed.itemTotal !== Number(claimed.itemTotal)) {
      problems.push(`Item total differs: stored ₹${claimed.itemTotal}, recomputed ₹${recomputed.itemTotal}.`);
    }

    // Any item price that differs from the CURRENT menu price.
    for (const it of order.items || []) {
      const menuItem = menu.items.find((m) => m.id === it.itemId);
      if (menuItem && menuItem.price !== it.price) {
        problems.push(`"${it.name}" now costs ₹${menuItem.price} (ordered at ₹${it.price}).`);
      }
      if (menuItem && menuItem.available === false) {
        problems.push(`"${it.name}" is currently marked Unavailable.`);
      }
    }

    // Coupon validity by its own rules.
    if (order.couponCode && settings) {
      // Checked softly: discount ≤ itemTotal is enforced by rules; deeper
      // coupon rules are re-checked visually by the admin.
      if (Number(claimed.discount) > Number(claimed.itemTotal)) {
        problems.push(`Coupon ${order.couponCode} discount exceeds the item total.`);
      }
    }

    return problems;
  }, [order, settings, menu]);

  if (order === undefined) return <Spinner label="Loading order…" />;
  if (order === null) {
    return (
      <div className="max-w-4xl">
        <p className="font-bold text-muted">Order not found.</p>
        <Link to="/admin/orders" className="text-primary font-extrabold">
          ← Back to orders
        </Link>
      </div>
    );
  }

  const allowed = ALLOWED_TRANSITIONS[order.status] || [];
  const customer = order.customer || {};
  const phoneLink = `tel:+91${customer.phone}`;
  const waCustomer = buildWhatsAppLink(customer.phone, buildStatusMessage({
    name: customer.name,
    orderId: order.orderId,
    status: order.status,
    eta: settings?.eta,
  }));

  async function applyStatus() {
    if (!confirm || busy) return;
    setBusy(true);
    try {
      await updateOrderStatus({
        orderId: order.orderId,
        to: confirm.to,
        by: admin.uid,
        note: confirm.needsReason ? reason.trim() || null : null,
        rejectReason: confirm.to === 'rejected' ? reason.trim() || null : order.rejectReason,
        ...(confirm.to === 'cancelled' ? { rejectReason: reason.trim() || order.rejectReason } : {}),
      });
      await logAdminAction({
        adminUid: admin.uid,
        action: `status:${confirm.to}`,
        orderId: order.orderId,
        detail: confirm.needsReason ? reason.trim() : null,
      });
      show(`Order moved to ${STATUS_LABELS[confirm.to]}.`, 'success');
      setConfirm(null);
      setReason('');
      setShowWhatsapp(true);
    } catch (err) {
      show(err?.message || 'Could not update the order.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function saveNote() {
    if (!noteText.trim() || busy) return;
    setBusy(true);
    try {
      await updateOrderNote(order.orderId, noteText.trim());
      await logAdminAction({ adminUid: admin.uid, action: 'note', orderId: order.orderId });
      show('Note saved.', 'success');
      setNoteOpen(false);
      setNoteText('');
    } catch (err) {
      show(err?.message || 'Could not save the note.', 'error');
    } finally {
      setBusy(false);
    }
  }

  // When the customer pressed “I have paid” (first payment_submitted entry) —
  // the most useful clue when no UTR was provided.
  const paymentSubmittedAt =
    (order.statusHistory || []).find((h) => h.status === 'payment_submitted')?.at || null;

  // Action buttons per current status.
  const actions = [];
  if (order.status === 'awaiting_payment') {
    // Unpaid: the customer has not confirmed payment — the only possible
    // action is cancelling (reason optional). No confirm/reject, no bill.
    actions.push({ to: 'cancelled', label: 'Cancel order', danger: true, needsReason: true });
  }
  if (order.status === 'payment_submitted') {
    actions.push({ to: 'confirmed', label: '✔ Payment received – Confirm order', primary: true });
    actions.push({ to: 'rejected', label: '✖ Payment not received', danger: true, needsReason: true });
  }
  if (order.status === 'placed') {
    actions.push({ to: 'confirmed', label: 'Confirm order', primary: true });
    actions.push({ to: 'cancelled', label: 'Cancel', danger: true, needsReason: true });
  }
  if (order.status === 'confirmed') {
    actions.push({ to: 'preparing', label: 'Start preparing', primary: true });
    actions.push({ to: 'cancelled', label: 'Cancel order', danger: true, needsReason: true });
  }
  if (order.status === 'preparing') {
    actions.push({ to: 'out_for_delivery', label: 'Out for delivery', primary: true });
    actions.push({ to: 'cancelled', label: 'Cancel order', danger: true, needsReason: true });
  }
  if (order.status === 'out_for_delivery') {
    actions.push({ to: 'delivered', label: 'Mark delivered', primary: true });
    actions.push({ to: 'cancelled', label: 'Cancel order', danger: true, needsReason: true });
  }

  return (
    <div className="max-w-4xl">
      <Link to="/admin/orders" className="inline-flex items-center gap-1.5 text-primary font-extrabold text-sm min-h-[44px] hover:underline">
        <IconArrowLeft className="w-4 h-4" /> Orders
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-3 mt-2">
        <div>
          <h1 className="font-display font-extrabold text-2xl text-ink">{order.orderId}</h1>
          <p className="text-muted text-sm mt-0.5">
            {dateTime(order.createdAt)}
            {order.updatedAt && order.updatedAt !== order.createdAt ? ` · updated ${timelineTime(order.updatedAt)}` : ''}
          </p>
        </div>
        <StatusChip status={order.status} />
      </div>

      {/* Integrity banner */}
      {integrity && integrity.length > 0 && (
        <div className="mt-4 rounded-2xl bg-red-50 border-2 border-red-300 p-4" role="alert">
          <p className="font-extrabold text-red-700">Amount mismatch: check before confirming</p>
          <ul className="mt-2 space-y-1 text-sm text-red-700 list-disc list-inside">
            {integrity.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-4 mt-5">
        {/* Customer */}
        <section className="bg-white rounded-3xl shadow-card p-5 border border-hairline/60" aria-label="Customer">
          <h2 className="font-display font-extrabold text-lg text-ink">Customer</h2>
          <p className="font-bold text-ink mt-3">{customer.name}</p>
          <div className="flex flex-wrap gap-2 mt-2">
            <a
              href={phoneLink}
              className="inline-flex items-center gap-1.5 rounded-full bg-mint text-primary text-xs font-extrabold px-4 py-2.5 min-h-[40px] hover:bg-primary hover:text-white"
            >
              <IconPhone /> {customer.phone}
            </a>
            <a
              href={buildWhatsAppLink(customer.phone, `Hello ${customer.name}, this is Daily Healthy Kitchen regarding your order ${order.orderId}.`)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full bg-primary text-white text-xs font-extrabold px-4 py-2.5 min-h-[40px] hover:bg-deep"
            >
              <IconWhatsApp className="w-4 h-4" /> WhatsApp
            </a>
          </div>
          {customer.altPhone ? (
            <div className="mt-3">
              <p className="text-xs font-bold text-muted uppercase tracking-wide">Alternate</p>
              <div className="flex flex-wrap gap-2 mt-1.5">
                <a
                  href={`tel:+91${customer.altPhone}`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-mint text-primary text-xs font-extrabold px-4 py-2.5 min-h-[40px] hover:bg-primary hover:text-white"
                >
                  <IconPhone /> {customer.altPhone}
                </a>
                <a
                  href={buildWhatsAppLink(customer.altPhone, `Hello ${customer.name}, this is Daily Healthy Kitchen regarding your order ${order.orderId}.`)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-primary text-white text-xs font-extrabold px-4 py-2.5 min-h-[40px] hover:bg-deep"
                >
                  <IconWhatsApp className="w-4 h-4" /> WhatsApp
                </a>
              </div>
            </div>
          ) : null}
          <p className="text-muted text-sm mt-3">
            {[customer.address, customer.landmark, customer.location, customer.pincode].filter(Boolean).join(', ')}
          </p>
        </section>

        {/* Payment */}
        <section className="bg-white rounded-3xl shadow-card p-5 border border-hairline/60" aria-label="Payment">
          <h2 className="font-display font-extrabold text-lg text-ink">Payment</h2>
          <dl className="mt-3 space-y-2 text-sm">
            <Row label="Method" value={order.payment?.method === 'cod' ? 'Cash on Delivery' : 'UPI'} />
            {order.payment?.upiVpa && <Row label="UPI account" value={order.payment.upiVpa} />}
            <Row label="Coupon" value={order.couponCode || '—'} />
            <Row label="Discount" value={rupees(order.pricing?.discount || 0)} />
          </dl>
          {/* UTR — prominent so the admin can match it in the bank/UPI app */}
          <div className="mt-4 rounded-2xl bg-mint/60 p-4">
            {order.payment?.utr ? (
              <>
                <p className="font-extrabold text-deep text-xs uppercase tracking-wide">UTR / reference</p>
                <div className="flex items-center justify-between gap-3 mt-1">
                  <p className="font-display font-extrabold text-xl text-ink break-all">{order.payment.utr}</p>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(order.payment.utr);
                        show('UTR copied.', 'success');
                      } catch {
                        /* clipboard blocked */
                      }
                    }}
                    className="shrink-0 rounded-full bg-primary text-white text-xs font-extrabold px-4 min-h-[40px] hover:bg-deep"
                  >
                    Copy
                  </button>
                </div>
              </>
            ) : (
              <div>
                <p className="font-extrabold text-deep text-xs uppercase tracking-wide">Reference</p>
                <p className="font-bold text-ink text-sm mt-1">
                  Not provided — check the amount and time in your UPI/bank app.
                </p>
                <dl className="mt-3 space-y-1.5 text-sm">
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted font-semibold">Amount to match</dt>
                    <dd className="font-extrabold text-ink">{rupees(order.pricing?.total || 0)}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted font-semibold">Customer</dt>
                    <dd className="font-bold text-ink text-right">
                      {order.customer?.name} · {order.customer?.phone}
                    </dd>
                  </div>
                  {paymentSubmittedAt && (
                    <div className="flex justify-between gap-3">
                      <dt className="text-muted font-semibold">Customer pressed “I have paid”</dt>
                      <dd className="font-bold text-ink text-right">{dateTime(paymentSubmittedAt)}</dd>
                    </div>
                  )}
                </dl>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Items + totals */}
      <section className="bg-white rounded-3xl shadow-card p-5 border border-hairline/60 mt-4" aria-label="Items and totals">
        <h2 className="font-display font-extrabold text-lg text-ink">Items</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm mt-3">
            <thead>
              <tr className="text-muted text-xs uppercase tracking-wide text-left">
                <th className="pb-2 font-bold">Item</th>
                <th className="pb-2 font-bold text-right">Price</th>
                <th className="pb-2 font-bold text-right">Qty</th>
                <th className="pb-2 font-bold text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {(order.items || []).map((it) => (
                <tr key={it.itemId}>
                  <td className="py-2.5 font-bold uppercase tracking-wide text-ink">{it.name}</td>
                  <td className="py-2.5 text-right font-semibold">{rupees(it.price)}</td>
                  <td className="py-2.5 text-right font-semibold">{it.qty}</td>
                  <td className="py-2.5 text-right font-extrabold">{rupees(it.price * it.qty)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <dl className="border-t border-hairline mt-4 pt-4 space-y-2 text-sm max-w-xs ml-auto">
          <Row label="Item Total" value={rupees(order.pricing?.itemTotal)} />
          {Number(order.pricing?.discount) > 0 && (
            <Row label={`Discount (${order.couponCode})`} value={`−${rupees(order.pricing.discount)}`} />
          )}
          <Row label={`${settings?.gstLabel || 'GST'} (${order.pricing?.gstPercent}%)`} value={rupees(order.pricing?.gst)} />
          <Row label="Packaging" value={rupees(order.pricing?.packaging)} />
          <Row label="Delivery" value={rupees(order.pricing?.delivery)} />
          <div className="flex justify-between border-t border-hairline pt-3">
            <dt className="font-extrabold uppercase tracking-wide text-ink">Total</dt>
            <dd className="font-display font-extrabold text-xl text-ink">{rupees(order.pricing?.total)}</dd>
          </div>
        </dl>
      </section>

      {/* Actions */}
      <section className="bg-white rounded-3xl shadow-card p-5 border border-hairline/60 mt-4" aria-label="Actions">
        <h2 className="font-display font-extrabold text-lg text-ink mb-1">Actions</h2>

        {actions.length === 0 ? (
          <p className="text-muted text-sm py-3">
            This order is <strong>{STATUS_LABELS[order.status]}</strong> — no further actions.
          </p>
        ) : (
          <div className="grid sm:grid-cols-2 gap-3 mt-3">
            {actions.map((a) => (
              <button
                key={a.to + a.label}
                type="button"
                onClick={() => {
                  setReason('');
                  setConfirm(a);
                }}
                className={`min-h-[52px] rounded-2xl font-extrabold text-sm px-4 transition-colors ${
                  a.primary
                    ? 'bg-primary text-white hover:bg-deep'
                    : a.danger
                      ? 'bg-white border-2 border-red-300 text-red-600 hover:bg-red-50'
                      : 'bg-white border-2 border-hairline text-ink'
                }`}
              >
                {a.label}
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-wrap gap-3 mt-4">
          {/* No bill and no status message for an unpaid order. */}
          {order.status !== 'awaiting_payment' && (
            <button
              type="button"
              onClick={() => setPrintOpen(true)}
              className="inline-flex items-center gap-2 min-h-[44px] rounded-full border-2 border-hairline bg-white text-ink font-bold text-xs px-5 hover:bg-mint"
            >
              <IconPrint /> Print bill
            </button>
          )}
          <button
            type="button"
            onClick={() => setNoteOpen(true)}
            className="min-h-[44px] rounded-full border-2 border-hairline bg-white text-ink font-bold text-xs px-5 hover:bg-mint"
          >
            Add internal note
          </button>
          {order.status !== 'awaiting_payment' && (
            <a
              href={waCustomer}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 min-h-[44px] rounded-full bg-deep text-white font-bold text-xs px-5 hover:bg-primary"
            >
              <IconWhatsApp className="w-4 h-4" /> Notify customer on WhatsApp
            </a>
          )}
        </div>

        {showWhatsapp && (
          <p className="text-primary text-xs font-bold mt-3" role="status">
            Status updated. Use “Notify customer on WhatsApp” above to inform them.
          </p>
        )}

        {order.adminNote && (
          <div className="mt-4 rounded-2xl bg-mint/60 p-4 text-sm">
            <p className="font-extrabold text-deep text-xs uppercase tracking-wide">Internal note</p>
            <p className="text-ink mt-1">{order.adminNote}</p>
          </div>
        )}

        {(order.statusHistory || []).length > 0 && (
          <div className="mt-4 border-t border-hairline pt-4">
            <p className="font-extrabold text-xs uppercase tracking-wide text-muted mb-2">Status history</p>
            <ol className="space-y-1.5 text-sm">
              {[...(order.statusHistory || [])].reverse().map((h, i) => (
                <li key={i} className="flex flex-wrap gap-2">
                  <span className="font-bold text-ink">{STATUS_LABELS[h.status] || h.status}</span>
                  <span className="text-muted">{timelineTime(h.at)}</span>
                  <span className="text-muted text-xs">by {h.by === 'customer' ? 'customer' : 'admin'}</span>
                  {h.note && <span className="text-muted text-xs">— {h.note}</span>}
                </li>
              ))}
            </ol>
          </div>
        )}
      </section>

      {/* Confirm dialog */}
      <Modal
        open={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        title={confirm?.label || 'Confirm'}
      >
        <p className="text-sm text-muted">
          Move order <strong className="text-ink">{order.orderId}</strong> to{' '}
          <strong className="text-ink">{confirm && STATUS_LABELS[confirm.to]}</strong>?
        </p>
        {confirm?.needsReason && (
          <div className="mt-4">
            <label htmlFor="reason" className="block text-xs font-bold text-muted mb-1.5">
              Reason {confirm.to === 'cancelled' ? '(optional)' : '(required)'}
            </label>
            <textarea
              id="reason"
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full rounded-2xl border border-hairline bg-cream px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            />
            {confirm.to === 'rejected' && !reason.trim() && (
              <p className="text-red-600 text-xs font-bold mt-1">Please give a reason — the customer will see it.</p>
            )}
          </div>
        )}
        <div className="flex gap-3 mt-5">
          <button
            type="button"
            onClick={() => setConfirm(null)}
            className="flex-1 min-h-[48px] rounded-full border-2 border-hairline font-extrabold text-sm text-muted"
          >
            Back
          </button>
          <button
            type="button"
            onClick={applyStatus}
            disabled={busy || (confirm?.to === 'rejected' && !reason.trim())}
            className="flex-1 min-h-[48px] rounded-full bg-primary text-white font-extrabold text-sm disabled:opacity-50"
          >
            {busy ? 'Saving…' : 'Confirm'}
          </button>
        </div>
      </Modal>

      {/* Note dialog */}
      <Modal open={noteOpen} onClose={() => setNoteOpen(false)} title="Add internal note">
        <textarea
          rows={3}
          value={noteText}
          onChange={(e) => setNoteText(e.target.value)}
          placeholder="Visible only to the restaurant team"
          className="w-full rounded-2xl border border-hairline bg-cream px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
        />
        <button
          type="button"
          onClick={saveNote}
          disabled={busy || !noteText.trim()}
          className="w-full mt-4 min-h-[48px] rounded-full bg-primary text-white font-extrabold text-sm disabled:opacity-50"
        >
          {busy ? 'Saving…' : 'Save note'}
        </button>
      </Modal>

      {/* Print bill */}
      {printOpen && <PrintBill order={order} settings={settings} onClose={() => setPrintOpen(false)} />}
    </div>
  );
}

function Row({ label, value, strong }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted font-semibold">{label}</dt>
      <dd className={`text-right ${strong ? 'font-extrabold text-primary' : 'font-bold text-ink'}`}>{value}</dd>
    </div>
  );
}

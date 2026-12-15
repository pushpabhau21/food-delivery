// PrintBill (section 7.9) — print-optimised bill for 80 mm thermal paper
// and A4. Everything outside .print-bill is hidden by index.css @media print.
// Triggered with window.print().

import { rupees, dateTime } from '../lib/format.js';
import { IconPrint, IconClose } from '../components/icons.jsx';

export default function PrintBill({ order, settings, onClose }) {
  const b = settings?.business || {};
  const customer = order.customer || {};
  const statusLabel = {
    awaiting_payment: 'Awaiting Payment',
    payment_submitted: 'Payment Submitted',
    placed: 'Order Placed',
    confirmed: 'Order Confirmed',
    preparing: 'Preparing',
    out_for_delivery: 'Out for Delivery',
    delivered: 'Delivered',
    rejected: 'Payment Not Received',
    cancelled: 'Cancelled',
  }[order.status] || order.status;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="Print bill">
      {/* Toolbar (hidden on print) */}
      <div className="no-print max-w-sm mx-auto flex gap-3 mb-3">
        <button
          type="button"
          onClick={() => window.print()}
          className="flex-1 inline-flex items-center justify-center gap-2 min-h-[48px] rounded-full bg-primary text-white font-extrabold text-sm hover:bg-deep"
        >
          <IconPrint /> Print
        </button>
        <button
          type="button"
          onClick={onClose}
          className="min-h-[48px] px-5 rounded-full bg-white border border-hairline font-extrabold text-sm inline-flex items-center gap-2"
        >
          <IconClose /> Close
        </button>
      </div>

      {/* The bill */}
      <div className="print-bill max-w-sm mx-auto bg-white text-black p-4 font-mono text-[12px] leading-snug rounded-lg">
        <div className="text-center">
          <p className="font-bold uppercase text-[14px] tracking-wide">{b.name || 'Daily Healthy Kitchen'}</p>
          <p className="whitespace-pre-line text-[11px]">{b.address}</p>
          {b.gstin && <p className="text-[11px]">GSTIN: {b.gstin}</p>}
        </div>

        <hr className="my-2 border-dashed border-black" />

        <div className="flex justify-between">
          <span>Order: {order.orderId}</span>
        </div>
        <div className="flex justify-between">
          <span>{dateTime(order.createdAt)}</span>
          <span>{statusLabel}</span>
        </div>

        <hr className="my-2 border-dashed border-black" />

        <p>
          {customer.name} · {customer.phone}
        </p>
        {customer.altPhone ? <p>Alternate: {customer.altPhone}</p> : null}
        <p className="text-[11px]">
          {[customer.address, customer.landmark, customer.location, customer.pincode].filter(Boolean).join(', ')}
        </p>

        <hr className="my-2 border-dashed border-black" />

        <table className="w-full">
          <tbody>
            {(order.items || []).map((it) => (
              <tr key={it.itemId}>
                <td className="py-0.5">{it.name}</td>
                <td className="py-0.5 text-right">{it.qty}</td>
                <td className="py-0.5 text-right w-16">{rupees(it.price * it.qty)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <hr className="my-2 border-dashed border-black" />

        <div className="flex justify-between">
          <span>Subtotal</span>
          <span>{rupees(order.pricing?.itemTotal)}</span>
        </div>
        {Number(order.pricing?.discount) > 0 && (
          <div className="flex justify-between">
            <span>Discount {order.couponCode ? `(${order.couponCode})` : ''}</span>
            <span>-{rupees(order.pricing.discount)}</span>
          </div>
        )}
        <div className="flex justify-between">
          <span>{settings?.gstLabel || 'GST'} ({order.pricing?.gstPercent}%)</span>
          <span>{rupees(order.pricing?.gst)}</span>
        </div>
        <div className="flex justify-between">
          <span>Packaging</span>
          <span>{rupees(order.pricing?.packaging)}</span>
        </div>
        <div className="flex justify-between">
          <span>Delivery</span>
          <span>{rupees(order.pricing?.delivery)}</span>
        </div>

        <hr className="my-2 border-dashed border-black" />

        <div className="flex justify-between font-bold text-[14px]">
          <span>TOTAL</span>
          <span>{rupees(order.pricing?.total)}</span>
        </div>

        <div className="mt-2 text-[11px]">
          <p>Payment: {order.payment?.method === 'cod' ? 'Cash on Delivery' : 'UPI'}</p>
          {order.payment?.utr && <p>UTR: {order.payment.utr}</p>}
          <p>Status: {statusLabel}</p>
        </div>

        <hr className="my-2 border-dashed border-black" />

        <p className="text-center font-bold text-[13px] mt-2">Thank you!</p>
        <p className="text-center text-[10px]">Fresh • Healthy • Tasty</p>
      </div>
    </div>
  );
}

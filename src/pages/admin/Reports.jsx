// Reports (section 7.8) — date range totals + CSV export of orders.
// CSV cells starting with = + - @ or tab are prefixed with ' (no injection).

import { useState } from 'react';
import { fetchOrdersBetween } from '../../services/orderService.js';
import { toCsv, downloadCsv } from '../../lib/csv.js';
import { rupees, shortDate } from '../../lib/format.js';
import { Spinner } from '../../components/Loading.jsx';

function defaultRange() {
  const end = new Date();
  const start = new Date(Date.now() - 30 * 86400000);
  const pad = (n) => String(n).padStart(2, '0');
  return {
    from: `${start.getFullYear()}-${pad(start.getMonth() + 1)}-${pad(start.getDate())}`,
    to: `${end.getFullYear()}-${pad(end.getMonth() + 1)}-${pad(end.getDate())}`,
  };
}

export default function Reports() {
  const [range, setRange] = useState(defaultRange);
  const [orders, setOrders] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function run() {
    setBusy(true);
    setError(null);
    try {
      const from = new Date(`${range.from}T00:00:00+05:30`);
      const to = new Date(`${range.to}T23:59:59.999+05:30`);
      if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) throw new Error('Pick a valid date range.');
      const list = await fetchOrdersBetween(from, to);
      setOrders(list);
    } catch (err) {
      setError(err?.message || 'Could not load the report.');
      setOrders(null);
    } finally {
      setBusy(false);
    }
  }

  const valid = (orders || []).filter((o) => o.status !== 'cancelled' && o.status !== 'rejected');
  const revenue = valid.reduce((n, o) => n + Number(o.pricing?.total || 0), 0);
  const byStatus = {};
  for (const o of orders || []) byStatus[o.status] = (byStatus[o.status] || 0) + 1;

  function exportCsv() {
    if (!orders || orders.length === 0) return;
    const header = [
      'Order ID',
      'Date',
      'Customer',
      'Phone',
      'Alt phone',
      'Items',
      'Subtotal',
      'Discount',
      'GST',
      'Packaging',
      'Delivery',
      'Total',
      'Payment',
      'Status',
    ];
    const rows = orders.map((o) => [
      o.orderId,
      o.createdAt?.toDate ? o.createdAt.toDate().toLocaleString('en-IN') : '',
      o.customer?.name || '',
      o.customer?.phone || '',
      o.customer?.altPhone || '',
      (o.items || []).map((i) => `${i.name} x${i.qty}`).join('; '),
      o.pricing?.itemTotal ?? '',
      o.pricing?.discount ?? '',
      o.pricing?.gst ?? '',
      o.pricing?.packaging ?? '',
      o.pricing?.delivery ?? '',
      o.pricing?.total ?? '',
      o.payment?.method || '',
      o.status || '',
    ]);
    downloadCsv(`dhk-orders-${range.from}-to-${range.to}.csv`, toCsv([header, ...rows]));
  }

  return (
    <div className="max-w-5xl">
      <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-ink">Reports</h1>

      <div className="flex flex-wrap items-end gap-3 mt-5 bg-white rounded-3xl shadow-card p-5 border border-hairline/60">
        <div>
          <label htmlFor="r-from" className="block text-xs font-bold text-muted mb-1.5">
            From
          </label>
          <input
            id="r-from"
            type="date"
            value={range.from}
            onChange={(e) => setRange({ ...range, from: e.target.value })}
            className="min-h-[44px] rounded-2xl border border-hairline bg-cream px-4 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>
        <div>
          <label htmlFor="r-to" className="block text-xs font-bold text-muted mb-1.5">
            To
          </label>
          <input
            id="r-to"
            type="date"
            value={range.to}
            onChange={(e) => setRange({ ...range, to: e.target.value })}
            className="min-h-[44px] rounded-2xl border border-hairline bg-cream px-4 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>
        <button
          type="button"
          onClick={run}
          disabled={busy}
          className="min-h-[44px] rounded-full bg-primary text-white font-extrabold text-sm px-6 hover:bg-deep disabled:opacity-60"
        >
          {busy ? 'Loading…' : 'Run report'}
        </button>
        {orders && orders.length > 0 && (
          <button
            type="button"
            onClick={exportCsv}
            className="min-h-[44px] rounded-full bg-deep text-white font-extrabold text-sm px-6 hover:bg-primary"
          >
            Export CSV
          </button>
        )}
      </div>

      {error && (
        <div className="mt-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm font-bold p-4" role="alert">
          {error}
        </div>
      )}

      {busy && orders === null && <Spinner label="Running report…" />}

      {orders && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mt-5">
            <Card label="Orders" value={String(orders.length)} />
            <Card label="Revenue" value={rupees(revenue)} />
            <Card label="Cancelled / rejected" value={String((byStatus.cancelled || 0) + (byStatus.rejected || 0))} />
            <Card label="Unpaid orders" value={String(byStatus.awaiting_payment || 0)} />
            <Card label="Average value" value={valid.length ? rupees(Math.round(revenue / valid.length)) : '₹0'} />
          </div>

          {orders.length === 0 ? (
            <p className="text-muted font-bold py-14 text-center">No orders in this range.</p>
          ) : (
            <div className="bg-white rounded-3xl shadow-card border border-hairline/60 mt-5 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-wide text-muted border-b border-hairline">
                    <th className="p-3 font-bold">Order</th>
                    <th className="p-3 font-bold">Date</th>
                    <th className="p-3 font-bold">Customer</th>
                    <th className="p-3 font-bold text-right">Total</th>
                    <th className="p-3 font-bold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {orders.map((o) => (
                    <tr key={o.orderId}>
                      <td className="p-3 font-bold text-ink">{o.orderId}</td>
                      <td className="p-3 text-muted whitespace-nowrap">{o.createdAt?.toDate ? shortDate(o.createdAt) : ''}</td>
                      <td className="p-3 text-ink">
                        {o.customer?.name}
                        <span className="text-muted text-xs block">{o.customer?.phone}</span>
                      </td>
                      <td className="p-3 text-right font-extrabold text-ink">{rupees(o.pricing?.total)}</td>
                      <td className="p-3 text-muted capitalize text-xs font-bold">{o.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Card({ label, value }) {
  return (
    <div className="bg-white rounded-3xl shadow-card p-5 border border-hairline/60">
      <p className="text-muted text-[11px] font-extrabold uppercase tracking-widest">{label}</p>
      <p className="font-display font-extrabold text-3xl text-ink mt-1.5">{value}</p>
    </div>
  );
}

// Dashboard (section 7.4) — today's numbers, pending count, 7-day bar chart
// and top-5 items this week. One bounded query (last 7 days), computed client-side.

import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchRecentOrders } from '../../services/orderService.js';
import { rupees, shortDate } from '../../lib/format.js';
import { Spinner } from '../../components/Loading.jsx';

export default function Dashboard() {
  const [orders, setOrders] = useState(undefined);

  useEffect(() => {
    let cancelled = false;
    fetchRecentOrders(7)
      .then((list) => {
        if (!cancelled) setOrders(list);
      })
      .catch(() => {
        if (!cancelled) setOrders([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const data = useMemo(() => {
    if (!orders) return null;
const valid = orders.filter((o) => o.status !== 'cancelled' && o.status !== 'rejected' && o.status !== 'awaiting_payment');
    // "Today" in the store timezone (Asia/Kolkata).
    const todayKey = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date()); // YYYY-MM-DD

    const dayKey = (ts) => {
      const d = ts?.toDate ? ts.toDate() : ts instanceof Date ? ts : null;
      if (!d) return '';
      return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(d);
    };

    const todays = valid.filter((o) => dayKey(o.createdAt) === todayKey);
    const revenueToday = todays.reduce((n, o) => n + Number(o.pricing?.total || 0), 0);
    const pending = orders.filter((o) => o.status === 'payment_submitted' || o.status === 'placed').length;
        const unpaid = orders.filter((o) => o.status === 'awaiting_payment').length;
    const aov = valid.length > 0 ? Math.round(valid.reduce((n, o) => n + Number(o.pricing?.total || 0), 0) / valid.length) : 0;

    // Last-7-days buckets (store timezone), oldest → newest.
    const buckets = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const key = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(d);
      buckets.push({
        key,
        label: new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'short' }).format(d),
        revenue: 0,
        count: 0,
      });
    }
    const byKey = new Map(buckets.map((b) => [b.key, b]));
    for (const o of valid) {
      const b = byKey.get(dayKey(o.createdAt));
      if (b) {
        b.revenue += Number(o.pricing?.total || 0);
        b.count += 1;
      }
    }

    // Top 5 items this week by quantity.
    const qtyMap = new Map();
    for (const o of valid) {
      for (const it of o.items || []) {
        qtyMap.set(it.name, (qtyMap.get(it.name) || 0) + Number(it.qty || 0));
      }
    }
    const top5 = [...qtyMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);

    return { ordersToday: todays.length, revenueToday, pending, unpaid, aov, buckets, top5 };
  }, [orders]);

  if (!data) return <Spinner label="Loading dashboard…" />;

  const maxRevenue = Math.max(1, ...data.buckets.map((b) => b.revenue));

  return (
    <div className="max-w-6xl">
      <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-ink">Dashboard</h1>
      <p className="text-muted text-sm mt-1">Last 7 days · times in Asia/Kolkata</p>

      {/* Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mt-5">
        <Card label="Orders today" value={String(data.ordersToday)} />
        <Card label="Revenue today" value={rupees(data.revenueToday)} />
        <Card
          label="Pending verification"
          value={String(data.pending)}
          link={data.pending > 0 ? { to: '/admin/orders', text: 'Open orders →' } : null}
        />
        <Card label="Average order value" value={rupees(data.aov)} />
      </div>

      <div className="grid lg:grid-cols-3 gap-4 mt-6">
        {/* Bar chart */}
        <section className="lg:col-span-2 bg-white rounded-3xl shadow-card p-5 border border-hairline/60" aria-label="Revenue, last 7 days">
          <h2 className="font-display font-extrabold text-lg text-ink">Revenue · last 7 days</h2>
          <div className="flex items-end gap-2 sm:gap-4 h-48 mt-5" role="img" aria-label="Bar chart of daily revenue">
            {data.buckets.map((b) => (
              <div key={b.key} className="flex-1 flex flex-col items-center gap-2 min-w-0">
                <span className="text-[10px] font-bold text-muted truncate max-w-full">
                  {b.revenue > 0 ? rupees(b.revenue) : ''}
                </span>
                <div
                  className="w-full bg-primary rounded-t-lg transition-all"
                  style={{ height: `${Math.max(4, (b.revenue / maxRevenue) * 130)}px` }}
                  title={`${shortDate(b.key)}: ${rupees(b.revenue)} (${b.count} orders)`}
                />
                <span className="text-[10px] font-bold text-muted">{b.label}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Top items */}
        <section className="bg-white rounded-3xl shadow-card p-5 border border-hairline/60" aria-label="Top items">
          <h2 className="font-display font-extrabold text-lg text-ink">Top 5 this week</h2>
          {data.top5.length === 0 ? (
            <p className="text-muted text-sm mt-4">No sales yet in the last 7 days.</p>
          ) : (
            <ol className="mt-3 space-y-3">
              {data.top5.map(([name, qty], i) => (
                <li key={name} className="flex items-center gap-3 text-sm">
                  <span className="w-7 h-7 rounded-full bg-mint text-primary font-extrabold grid place-items-center text-xs shrink-0">
                    {i + 1}
                  </span>
                  <span className="font-bold text-ink truncate flex-1">{name}</span>
                  <span className="font-extrabold text-primary shrink-0">× {qty}</span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
}

function Card({ label, value, link }) {
  return (
    <div className="bg-white rounded-3xl shadow-card p-5 border border-hairline/60">
      <p className="text-muted text-[11px] font-extrabold uppercase tracking-widest">{label}</p>
      <p className="font-display font-extrabold text-3xl text-ink mt-1.5">{value}</p>
      {link && (
        <Link to={link.to} className="text-primary text-xs font-bold underline mt-1 inline-block">
          {link.text}
        </Link>
      )}
    </div>
  );
}

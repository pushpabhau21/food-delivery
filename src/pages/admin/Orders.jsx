// Orders (section 7.3) — the admin's most important screen.
// Real-time list, tab filters, search, date filter, new-order alerts
// (beep / title flash / banner / notification) and a "Load older" button.

import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  adminOrdersQuery,
} from '../../services/orderService.js';
import { onSnapshot } from 'firebase/firestore';
import { db } from '../../firebase.js';
import { useOrderAlerts } from '../../admin/alerts.js';
import StatusChip from '../../components/StatusChip.jsx';
import { Spinner } from '../../components/Loading.jsx';
import { rupees, dateTime, itemsLabel } from '../../lib/format.js';
import { STATUS_CHIPS } from '../../config/constants.js';

const TABS = [
  { id: 'needs', label: 'Needs action' },
  { id: 'unpaid', label: 'Unpaid' },
  { id: 'active', label: 'Active' },
  { id: 'completed', label: 'Completed' },
  { id: 'cancelled', label: 'Cancelled / Rejected' },
  { id: 'all', label: 'All' },
];

export default function Orders() {
  const [tab, setTab] = useState('needs');
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [orders, setOrders] = useState(null);
  const [cursor, setCursor] = useState(null);
  const [olderBusy, setOlderBusy] = useState(false);
  const [allLoaded, setAllLoaded] = useState(false);
  const [error, setError] = useState(null);
  const navigate = useNavigate();

  // Live subscription for the active tab (newest 100).
  useEffect(() => {
    setError(null);
    setOrders(null);
    setCursor(null);
    setAllLoaded(false);
    const unsub = onSnapshot(
      adminOrdersQuery(tab, 100),
      (snap) => {
        setOrders(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setCursor(snap.docs[snap.docs.length - 1] || null);
        setAllLoaded(snap.docs.length < 100);
      },
      (err) => {
        setError(err?.message || 'Could not load orders.');
        setOrders([]);
      }
    );
    return unsub;
  }, [tab]);

  // New-order alerts while this panel page is open.
  const needsOrders = useMemo(
    () => (orders || []).filter((o) => o.status === 'payment_submitted' || o.status === 'placed'),
    [orders]
  );
  const alerts = useOrderAlerts(tab === 'needs' ? needsOrders : []);

  async function loadOlder() {
    if (!cursor || olderBusy) return;
    setOlderBusy(true);
    try {
      const q = adminOrdersQuery(tab, 100, cursor);
      const { getDocs } = await import('firebase/firestore');
      const snap = await getDocs(q);
      setOrders((prev) => {
        const seen = new Set(prev.map((o) => o.id));
        return [...prev, ...snap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((o) => !seen.has(o.id))];
      });
      if (snap.docs.length > 0) setCursor(snap.docs[snap.docs.length - 1]);
      if (snap.docs.length < 100) setAllLoaded(true);
    } finally {
      setOlderBusy(false);
    }
  }

  // Client-side search + date filter over the loaded page.
  const visible = useMemo(() => {
    let list = orders || [];
    const q = search.trim().toLowerCase();
    if (q) {
      const digits = q.replace(/\D/g, '');
      list = list.filter(
        (o) =>
          String(o.orderId || '').toLowerCase().includes(q) ||
          String(o.customer?.name || '').toLowerCase().includes(q) ||
          (digits && String(o.customer?.phone || '').includes(digits)) ||
          (digits && String(o.customer?.altPhone || '').includes(digits))
      );
    }
    if (dateFilter) {
      list = list.filter((o) => {
        const d = o.createdAt?.toDate ? o.createdAt.toDate() : null;
        if (!d) return false;
        const key = new Intl.DateTimeFormat('en-CA', {
          timeZone: 'Asia/Kolkata',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
        }).format(d);
        return key === dateFilter;
      });
    }
    return list;
  }, [orders, search, dateFilter]);

  return (
    <div className="max-w-6xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-ink">Orders</h1>
        {alerts.unlocked ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={alerts.setSound.bind(null, !alerts.prefs.soundEnabled)}
              aria-pressed={alerts.prefs.soundEnabled}
              className="rounded-full border-2 border-hairline bg-white text-muted font-bold text-xs px-4 min-h-[40px] hover:bg-mint"
            >
              Sound: {alerts.prefs.soundEnabled ? 'On' : 'Off'}
            </button>
            <button
              type="button"
              onClick={alerts.silence}
              className="rounded-full border-2 border-hairline bg-white text-muted font-bold text-xs px-4 min-h-[40px] hover:bg-mint"
            >
              Silence
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={alerts.enable}
            className="rounded-full bg-primary text-white font-extrabold text-xs px-5 min-h-[40px] hover:bg-deep"
          >
            Enable alerts
          </button>
        )}
      </div>

      {/* New-order banner */}
      {alerts.pendingCount > 0 && (
        <div
          className="mt-4 rounded-2xl bg-gold/20 border-2 border-gold px-4 py-3 flex items-center justify-between gap-3"
          role="alert"
        >
          <p className="font-extrabold text-ink text-sm">
            {alerts.pendingCount} new order{alerts.pendingCount > 1 ? 's' : ''} need{alerts.pendingCount > 1 ? '' : 's'} your
            attention!
          </p>
          <button
            type="button"
            onClick={alerts.silence}
            className="text-xs font-extrabold text-deep underline shrink-0"
          >
            Silence
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-2 mt-5 overflow-x-auto scrollbar-none pb-1" role="tablist" aria-label="Order filters">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`min-h-[40px] rounded-full px-4 text-xs font-extrabold whitespace-nowrap border-2 transition-colors ${
              tab === t.id ? 'bg-primary text-white border-primary' : 'bg-white text-muted border-hairline'
            }`}
          >
            {t.label}
            {t.id === 'needs' && needsOrders.length > 0 && tab !== 'needs' ? ` (${needsOrders.length})` : ''}
          </button>
        ))}
      </div>

      {/* Search + date */}
      <div className="flex flex-wrap gap-3 mt-4">
        <label htmlFor="o-search" className="sr-only">
          Search orders
        </label>
        <input
          id="o-search"
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search order ID, name or phone"
          className="flex-1 min-w-[220px] min-h-[44px] rounded-2xl border border-hairline bg-white px-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
        />
        <label htmlFor="o-date" className="sr-only">
          Filter by date
        </label>
        <input
          id="o-date"
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="min-h-[44px] rounded-2xl border border-hairline bg-white px-4 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-primary"
        />
        {dateFilter && (
          <button
            type="button"
            onClick={() => setDateFilter('')}
            className="min-h-[44px] rounded-2xl border border-hairline bg-white px-4 text-xs font-bold text-muted"
          >
            Clear date
          </button>
        )}
      </div>

      {error && (
        <div className="mt-5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm font-bold p-4" role="alert">
          {error}{' '}
          <button type="button" className="underline" onClick={() => setTab((t) => t)}>
            Retry
          </button>
        </div>
      )}

      {orders === null && !error ? (
        <Spinner label="Loading orders…" />
      ) : visible.length === 0 ? (
        <p className="text-muted font-bold py-14 text-center">No orders in this view.</p>
      ) : (
        <ul className="mt-5 space-y-3">
          {visible.map((o) => {
            const qty = (o.items || []).reduce((n, i) => n + i.qty, 0);
            const isNew = o.status === 'payment_submitted' || o.status === 'placed';
            return (
              <li key={o.orderId}>
                <button
                  type="button"
                  onClick={() => {
                    alerts.acknowledge(o.orderId);
                    navigate(`/admin/orders/${o.orderId}`);
                  }}
                  className={`w-full text-left bg-white rounded-2xl shadow-card border p-4 hover:border-primary/50 transition-colors ${
                    isNew ? 'border-gold' : 'border-hairline/60'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-display font-extrabold text-ink">
                        {o.orderId}
                        {isNew && <span className="ml-2 text-gold text-xs">★ NEW</span>}
                      </p>
                      <p className="text-muted text-xs mt-0.5">{dateTime(o.createdAt)}</p>
                    </div>
                    <StatusChip status={o.status} />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mt-3 text-sm">
                    <p className="font-semibold text-ink">
                      {o.customer?.name} · {o.customer?.phone}
                    </p>
                    <p className="font-bold text-ink">
                      {itemsLabel(qty)} · {rupees(o.pricing?.total)} · {STATUS_CHIPS[o.status]}
                    </p>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {!allLoaded && orders !== null && orders.length > 0 && (
        <div className="text-center mt-5">
          <button
            type="button"
            onClick={loadOlder}
            disabled={olderBusy}
            className="rounded-full bg-white border-2 border-hairline text-ink font-extrabold text-sm px-6 min-h-[46px] hover:bg-mint disabled:opacity-60"
          >
            {olderBusy ? 'Loading…' : 'Load older'}
          </button>
        </div>
      )}
    </div>
  );
}

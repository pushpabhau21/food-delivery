// Customers (read-only, section 7.8) — profiles + order stats, search by
// name, phone or email, tap to see their orders. Personal-data notice on top.

import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { fetchCustomers, fetchCustomerStats } from '../../services/adminService.js';
import { Spinner } from '../../components/Loading.jsx';
import { rupees, shortDate } from '../../lib/format.js';

export default function Customers() {
  const [users, setUsers] = useState(undefined);
  const [stats, setStats] = useState({});
  const [search, setSearch] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;
    fetchCustomers()
      .then(async (list) => {
        if (cancelled) return;
        setUsers(list);
        // Per-customer stats via cheap count queries, page by page.
        const map = {};
        for (const u of list.slice(0, 50)) {
          map[u.uid] = await fetchCustomerStats(u.uid);
          if (cancelled) return;
          setStats({ ...map });
        }
      })
      .catch(() => {
        if (!cancelled) setUsers([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (users === undefined) return <Spinner label="Loading customers…" />;

  const q = search.trim().toLowerCase();
  const filtered = q
    ? users.filter(
        (u) =>
          String(u.name || '').toLowerCase().includes(q) ||
          String(u.email || '').toLowerCase().includes(q) ||
          String(u.phone || '').includes(q.replace(/\D/g, ''))
      )
    : users;

  return (
    <div className="max-w-5xl">
      <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-ink">Customers</h1>

      <div className="mt-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-bold px-4 py-3" role="note">
        Contains personal data. Do not share.
      </div>

      <input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search by name, phone or email"
        aria-label="Search customers"
        className="w-full min-h-[46px] rounded-2xl border border-hairline bg-white px-4 text-sm mt-4 focus:outline-none focus:ring-2 focus:ring-primary"
      />

      {filtered.length === 0 ? (
        <p className="text-muted font-bold py-14 text-center">No customers found.</p>
      ) : (
        <ul className="mt-5 space-y-3">
          {filtered.map((u) => {
            const s = stats[u.uid] || {};
            return (
              <li key={u.uid}>
                <button
                  type="button"
                  onClick={() => navigate(`/admin/orders`)}
                  className="w-full text-left bg-white rounded-2xl shadow-card border border-hairline/60 p-4 hover:border-primary/50 transition-colors"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-bold text-ink">{u.name || 'Unnamed'}</p>
                      <p className="text-muted text-xs mt-0.5">{u.email || 'No email'}</p>
                      <p className="text-muted text-xs mt-0.5">{u.phone || 'No phone'}</p>
                    </div>
                    <div className="text-right text-sm">
                      <p className="font-extrabold text-ink">{s.orders ?? '…'} orders</p>
                      <p className="text-muted text-xs">
                        {rupees(s.spent || 0)}
                        {s.lastOrderAt ? ` · last ${shortDate(s.lastOrderAt)}` : ''}
                      </p>
                    </div>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

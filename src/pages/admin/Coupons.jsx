// Coupons (owner only, section 7.7) — create/edit/disable codes with usage
// counts (count queries), validation and the visible/active toggles.

import { useEffect, useState } from 'react';
import { collection, doc, onSnapshot, setDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../../firebase.js';
import { useToast } from '../../components/Toast.jsx';
import Modal from '../../components/Modal.jsx';
import { Spinner } from '../../components/Loading.jsx';
import { isValidCouponCodeFormat, normalizeCouponCode, couponChipLabel } from '../../lib/coupons.js';
import { countCouponUses } from '../../services/orderService.js';
import { logAdminAction } from '../../services/adminService.js';
import { useAdmin } from '../../admin/AdminGuard.jsx';

const EMPTY = {
  code: '',
  type: 'percent',
  value: 10,
  minOrder: 0,
  maxDiscount: '',
  startsAt: '',
  endsAt: '',
  maxTotalUses: '',
  maxUsesPerCustomer: '',
  firstOrderOnly: false,
  visible: true,
  active: true,
};

export default function Coupons() {
  const { show } = useToast();
  const { admin } = useAdmin();
  const [coupons, setCoupons] = useState(undefined);
  const [uses, setUses] = useState({});
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, 'coupons'),
      async (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setCoupons(list);
        // Usage counts (admin-side; customer queries are uid-constrained).
        const counts = {};
        for (const c of list) {
          try {
            counts[c.id] = await countCouponUses(c.id);
          } catch {
            counts[c.id] = null;
          }
        }
        setUses(counts);
      },
      () => setCoupons([])
    );
    return unsub;
  }, []);

  async function save() {
    if (!editing || busy) return;
    const code = normalizeCouponCode(editing.code);
    if (!isValidCouponCodeFormat(code)) {
      setError('Code must be 3–20 characters: A–Z, 0–9, - or _.');
      return;
    }
    if (editing.type === 'percent' && (Number(editing.value) < 1 || Number(editing.value) > 100)) {
      setError('Percent must be between 1 and 100.');
      return;
    }
    if (editing.type === 'flat' && Number(editing.value) < 1) {
      setError('Flat discount must be at least ₹1.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const payload = {
        type: editing.type,
        value: editing.type === 'freeDelivery' ? 0 : Number(editing.value),
        minOrder: Number(editing.minOrder) || 0,
        maxDiscount: editing.maxDiscount === '' ? null : Number(editing.maxDiscount),
        startsAt: editing.startsAt ? new Date(editing.startsAt) : null,
        endsAt: editing.endsAt ? new Date(editing.endsAt) : null,
        maxTotalUses: editing.maxTotalUses === '' ? null : Number(editing.maxTotalUses),
        maxUsesPerCustomer: editing.maxUsesPerCustomer === '' ? null : Number(editing.maxUsesPerCustomer),
        firstOrderOnly: Boolean(editing.firstOrderOnly),
        visible: Boolean(editing.visible),
        active: Boolean(editing.active),
      };
      await setDoc(doc(db, 'coupons', code), payload, { merge: Boolean(editing.id) && editing.id !== code });
      if (editing.id && editing.id !== code) {
        // Code renamed → remove the old document.
        await deleteDoc(doc(db, 'coupons', editing.id));
      }
      await logAdminAction({ adminUid: admin.uid, action: 'coupon:save', orderId: null, detail: code });
      show(`Coupon ${code} saved.`, 'success');
      setEditing(null);
    } catch (err) {
      setError(err?.message || 'Could not save the coupon.');
    } finally {
      setBusy(false);
    }
  }

  async function toggle(c, field) {
    try {
      await setDoc(doc(db, 'coupons', c.id), { [field]: !c[field] }, { merge: true });
    } catch {
      show('Could not update the coupon.', 'error');
    }
  }

  if (coupons === undefined) return <Spinner label="Loading coupons…" />;

  return (
    <div className="max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-ink">Coupons</h1>
          <p className="text-muted text-sm mt-0.5">{coupons.length} code(s)</p>
        </div>
        <button
          type="button"
          onClick={() => setEditing({ ...EMPTY })}
          className="rounded-full bg-primary text-white font-extrabold text-xs px-6 min-h-[44px] hover:bg-deep"
        >
          + Create coupon
        </button>
      </div>

      {coupons.length === 0 ? (
        <p className="text-muted font-bold py-14 text-center">No coupons yet. Create your first one.</p>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-5">
          {coupons.map((c) => (
            <article key={c.id} className="bg-white rounded-3xl shadow-card p-5 border border-hairline/60">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-display font-extrabold text-lg text-ink">{c.id}</p>
                  <p className="text-muted text-xs mt-0.5">{couponChipLabel({ ...c, id: c.id })}</p>
                </div>
                <span
                  className={`text-[10px] font-extrabold uppercase px-2 py-1 rounded-full ${
                    c.active !== false ? 'bg-mint text-primary' : 'bg-hairline text-muted'
                  }`}
                >
                  {c.active !== false ? 'Active' : 'Off'}
                </span>
              </div>

              <dl className="mt-3 space-y-1 text-xs text-muted font-semibold">
                <div className="flex justify-between">
                  <dt>Used</dt>
                  <dd className="text-ink font-bold">{uses[c.id] ?? '…'} times</dd>
                </div>
                {c.firstOrderOnly && (
                  <div className="flex justify-between">
                    <dt>First order only</dt>
                    <dd className="text-ink font-bold">Yes</dd>
                  </div>
                )}
                {c.maxUsesPerCustomer != null && (
                  <div className="flex justify-between">
                    <dt>Per customer</dt>
                    <dd className="text-ink font-bold">{c.maxUsesPerCustomer}×</dd>
                  </div>
                )}
              </dl>

              <div className="flex gap-2 mt-4">
                <button
                  type="button"
                  onClick={() => toggle(c, 'active')}
                  aria-pressed={c.active !== false}
                  className={`flex-1 min-h-[40px] rounded-full text-xs font-extrabold border-2 ${
                    c.active !== false ? 'border-primary text-primary' : 'border-hairline text-muted'
                  }`}
                >
                  {c.active !== false ? 'Enabled' : 'Disabled'}
                </button>
                <button
                  type="button"
                  onClick={() => toggle(c, 'visible')}
                  aria-pressed={Boolean(c.visible)}
                  className={`flex-1 min-h-[40px] rounded-full text-xs font-extrabold border-2 ${
                    c.visible ? 'border-primary text-primary' : 'border-hairline text-muted'
                  }`}
                >
                  {c.visible ? 'On cart' : 'Hidden'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setEditing({
                      ...EMPTY,
                      ...c,
                      id: c.id,
                      code: c.id,
                      startsAt: toDateInput(c.startsAt),
                      endsAt: toDateInput(c.endsAt),
                      maxDiscount: c.maxDiscount ?? '',
                      maxTotalUses: c.maxTotalUses ?? '',
                      maxUsesPerCustomer: c.maxUsesPerCustomer ?? '',
                    })
                  }
                  className="min-h-[40px] rounded-full bg-mint text-primary text-xs font-extrabold px-4"
                >
                  Edit
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Editor */}
      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={editing?.id ? `Edit ${editing.id}` : 'Create coupon'} wide>
        {editing && (
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-muted mb-1.5">Code</label>
              <input
                value={editing.code}
                onChange={(e) => setEditing({ ...editing, code: e.target.value.toUpperCase() })}
                maxLength={20}
                className="w-full min-h-[46px] rounded-2xl border border-hairline bg-cream px-4 text-sm font-bold uppercase tracking-wide focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-muted mb-1.5">Type</label>
              <select
                value={editing.type}
                onChange={(e) => setEditing({ ...editing, type: e.target.value })}
                className="w-full min-h-[46px] rounded-2xl border border-hairline bg-cream px-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="percent">Percent (%)</option>
                <option value="flat">Flat (₹)</option>
                <option value="freeDelivery">Free delivery</option>
              </select>
            </div>

            {editing.type !== 'freeDelivery' && (
              <div>
                <label className="block text-xs font-bold text-muted mb-1.5">
                  Value {editing.type === 'percent' ? '(%)' : '(₹)'}
                </label>
                <input
                  type="number"
                  min={1}
                  value={editing.value}
                  onChange={(e) => setEditing({ ...editing, value: e.target.value })}
                  className="w-full min-h-[46px] rounded-2xl border border-hairline bg-cream px-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-muted mb-1.5">Min order (₹)</label>
              <input
                type="number"
                min={0}
                value={editing.minOrder}
                onChange={(e) => setEditing({ ...editing, minOrder: e.target.value })}
                className="w-full min-h-[46px] rounded-2xl border border-hairline bg-cream px-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>

            {editing.type === 'percent' && (
              <div>
                <label className="block text-xs font-bold text-muted mb-1.5">Max discount (₹, blank = none)</label>
                <input
                  type="number"
                  min={0}
                  value={editing.maxDiscount}
                  onChange={(e) => setEditing({ ...editing, maxDiscount: e.target.value })}
                  className="w-full min-h-[46px] rounded-2xl border border-hairline bg-cream px-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-muted mb-1.5">Starts (blank = now)</label>
              <input
                type="datetime-local"
                value={editing.startsAt}
                onChange={(e) => setEditing({ ...editing, startsAt: e.target.value })}
                className="w-full min-h-[46px] rounded-2xl border border-hairline bg-cream px-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-muted mb-1.5">Ends (blank = never)</label>
              <input
                type="datetime-local"
                value={editing.endsAt}
                onChange={(e) => setEditing({ ...editing, endsAt: e.target.value })}
                className="w-full min-h-[46px] rounded-2xl border border-hairline bg-cream px-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-muted mb-1.5">Max total uses (blank = ∞)</label>
              <input
                type="number"
                min={1}
                value={editing.maxTotalUses}
                onChange={(e) => setEditing({ ...editing, maxTotalUses: e.target.value })}
                className="w-full min-h-[46px] rounded-2xl border border-hairline bg-cream px-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-muted mb-1.5">Max uses per customer (blank = ∞)</label>
              <input
                type="number"
                min={1}
                value={editing.maxUsesPerCustomer}
                onChange={(e) => setEditing({ ...editing, maxUsesPerCustomer: e.target.value })}
                className="w-full min-h-[46px] rounded-2xl border border-hairline bg-cream px-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>

            <div className="sm:col-span-2 flex flex-wrap gap-5">
              <Check label="First order only" on={editing.firstOrderOnly} onChange={(v) => setEditing({ ...editing, firstOrderOnly: v })} />
              <Check label="Show on cart" on={editing.visible} onChange={(v) => setEditing({ ...editing, visible: v })} />
              <Check label="Active" on={editing.active} onChange={(v) => setEditing({ ...editing, active: v })} />
            </div>

            {error && (
              <p className="sm:col-span-2 text-red-600 text-sm font-bold" role="alert">
                {error}
              </p>
            )}

            <div className="sm:col-span-2 flex gap-3">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="flex-1 min-h-[48px] rounded-full border-2 border-hairline font-extrabold text-sm text-muted"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={save}
                disabled={busy}
                className="flex-1 min-h-[48px] rounded-full bg-primary text-white font-extrabold text-sm disabled:opacity-50"
              >
                {busy ? 'Saving…' : 'Save coupon'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function Check({ label, on, onChange }) {
  return (
    <label className="flex items-center gap-2 text-sm font-bold text-ink cursor-pointer">
      <input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} className="w-5 h-5 accent-primary" />
      {label}
    </label>
  );
}

function toDateInput(v) {
  if (!v) return '';
  const d = v?.toDate ? v.toDate() : new Date(v);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

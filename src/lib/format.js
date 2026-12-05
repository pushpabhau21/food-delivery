// Number, date and text formatting — en-IN throughout (section 3.2).

const rupeeFmt = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
});

// ₹1448 → "₹1,448". No decimals anywhere.
export function rupees(amount) {
  const n = Math.round(Number(amount) || 0);
  return rupeeFmt.format(n).replace(/^₹/, '₹');
}

// Plain number with Indian grouping (no symbol).
export function groupNumber(amount) {
  return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(Math.round(Number(amount) || 0));
}

// "3/12/2026, 8:25:09 pm" — day/month/year, 12-hour, lowercase am/pm.
export function dateTime(value) {
  const d = toDate(value);
  if (!d) return '—';
  const date = new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'numeric',
    year: 'numeric',
  }).format(d);
  return `${date}, ${time12(d, { seconds: true, pad: false })}`;
}

// Timeline times: "08:25 pm" (zero-padded hour, no seconds, lowercase).
export function timelineTime(value) {
  const d = toDate(value);
  if (!d) return '';
  return time12(d, { seconds: false, pad: true });
}

// Card-friendly date: "12 Mar 2026".
export function shortDate(value) {
  const d = toDate(value);
  if (!d) return '—';
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(d);
}

function time12(d, { seconds = false, pad = false } = {}) {
  let h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, '0');
  const s = seconds ? String(d.getSeconds()).padStart(2, '0') : null;
  const ampm = h >= 12 ? 'pm' : 'am';
  h = h % 12 || 12;
  const hh = pad ? String(h).padStart(2, '0') : String(h);
  return s != null ? `${hh}:${m}:${s} ${ampm}` : `${hh}:${m} ${ampm}`;
}

// Accepts Date | Firestore Timestamp | ISO string.
export function toDate(value) {
  if (!value) return null;
  if (value instanceof Date) return value;
  if (typeof value?.toDate === 'function') return value.toDate();
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

// "N items" / "1 item".
export function itemsLabel(count) {
  const n = Number(count) || 0;
  return `${n} ${n === 1 ? 'item' : 'items'}`;
}

// "3 items · ₹488 · Pending Verification" style summary line.
export function orderSummaryLine({ qty, total, chip }) {
  return `${itemsLabel(qty)} · ${rupees(total)} · ${chip}`;
}

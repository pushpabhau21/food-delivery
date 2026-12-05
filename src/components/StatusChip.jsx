// StatusChip — mint pill status label used across orders lists and detail.

import { STATUS_CHIPS } from '../config/constants.js';

const TONES = {
  delivered: 'bg-mint text-primary',
  confirmed: 'bg-mint text-primary',
  preparing: 'bg-mint text-primary',
  out_for_delivery: 'bg-mint text-primary',
  payment_submitted: 'bg-amber-100 text-amber-800',
  placed: 'bg-amber-100 text-amber-800',
  rejected: 'bg-red-100 text-red-700',
  cancelled: 'bg-red-100 text-red-700',
};

export default function StatusChip({ status, className = '' }) {
  const label = STATUS_CHIPS[status] || status || '';
  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-[11px] font-extrabold uppercase tracking-wide ${
        TONES[status] || 'bg-mint text-primary'
      } ${className}`}
    >
      {label}
    </span>
  );
}

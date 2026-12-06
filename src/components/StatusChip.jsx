// StatusChip — mint pill status label used across orders lists and detail.

import { STATUS_CHIPS } from '../config/constants.js';

const TONES = {
  rejected: 'bg-red-100 text-red-700',
  cancelled: 'bg-red-100 text-red-700',
};

export default function StatusChip({ status, className = '' }) {
  const label = STATUS_CHIPS[status] || status || '';
  return (
    <span
      className={`inline-flex items-center rounded-full px-3.5 py-1.5 text-[13px] font-bold ${
        TONES[status] || 'bg-mint text-deep'
      } ${className}`}
    >
      {label}
    </span>
  );
}

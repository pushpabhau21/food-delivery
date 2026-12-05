// FilterSheet — search filters bottom sheet (4.3.5): Food type, Sort,
// Max price, Clear / Apply. The badge shows the number of active filters.

import { useEffect, useState } from 'react';
import { IconClose } from './icons.jsx';

const EMPTY = { foodType: 'all', sort: 'recommended', maxPrice: null };

export function activeFilterCount(f) {
  let n = 0;
  if (f.foodType !== 'all') n += 1;
  if (f.sort !== 'recommended') n += 1;
  if (f.maxPrice != null) n += 1;
  return n;
}

export default function FilterSheet({ open, onClose, filters, maxMenuPrice = 400, onApply }) {
  const [draft, setDraft] = useState(filters || EMPTY);

  useEffect(() => {
    if (open) setDraft(filters || EMPTY);
  }, [open, filters]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true" aria-label="Filters">
      <button type="button" aria-label="Close filters" className="absolute inset-0 bg-black/45" onClick={onClose} tabIndex={-1} />
      <div className="relative w-full sm:max-w-lg bg-white rounded-t-3xl p-5 pb-[calc(20px+env(safe-area-inset-bottom))] max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-display font-extrabold text-lg text-ink">Filters</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-10 h-10 rounded-full bg-mint grid place-items-center text-primary"
          >
            <IconClose />
          </button>
        </div>

        <fieldset className="mb-5">
          <legend className="text-xs font-extrabold uppercase tracking-widest text-muted mb-2">Food type</legend>
          <div className="flex gap-2">
            {[
              { id: 'all', label: 'All' },
              { id: 'jain', label: 'Jain only' },
            ].map((o) => (
              <button
                key={o.id}
                type="button"
                aria-pressed={draft.foodType === o.id}
                onClick={() => setDraft((d) => ({ ...d, foodType: o.id }))}
                className={`flex-1 min-h-[44px] rounded-full font-bold text-sm border-2 transition-colors ${
                  draft.foodType === o.id ? 'bg-primary text-white border-primary' : 'bg-white text-muted border-hairline'
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="mb-5">
          <legend className="text-xs font-extrabold uppercase tracking-widest text-muted mb-2">Sort</legend>
          <div className="grid grid-cols-1 gap-2">
            {[
              { id: 'recommended', label: 'Recommended' },
              { id: 'price_asc', label: 'Price: low to high' },
              { id: 'price_desc', label: 'Price: high to low' },
            ].map((o) => (
              <button
                key={o.id}
                type="button"
                aria-pressed={draft.sort === o.id}
                onClick={() => setDraft((d) => ({ ...d, sort: o.id }))}
                className={`min-h-[44px] rounded-2xl font-bold text-sm border-2 px-4 text-left transition-colors ${
                  draft.sort === o.id ? 'bg-mint text-primary border-primary' : 'bg-white text-muted border-hairline'
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="mb-6">
          <legend className="text-xs font-extrabold uppercase tracking-widest text-muted mb-2">
            Max price {draft.maxPrice != null ? `· ₹${draft.maxPrice}` : '· Any'}
          </legend>
          <input
            type="range"
            min={50}
            max={maxMenuPrice}
            step={10}
            value={draft.maxPrice ?? maxMenuPrice}
            onChange={(e) => setDraft((d) => ({ ...d, maxPrice: Number(e.target.value) }))}
            className="w-full accent-primary"
            aria-label="Maximum price"
          />
        </fieldset>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => setDraft(EMPTY)}
            className="flex-1 min-h-[48px] rounded-full border-2 border-hairline font-extrabold text-sm text-muted"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={() => onApply(draft)}
            className="flex-1 min-h-[48px] rounded-full bg-primary text-white font-extrabold text-sm"
          >
            Apply
          </button>
        </div>
      </div>
    </div>
  );
}

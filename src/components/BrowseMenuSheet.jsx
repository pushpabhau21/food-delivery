// BrowseMenuSheet — bottom sheet opened by the floating MENU button (4.3):
// drag handle, title, close ✕, then one row per category with emoji tile.

import { useEffect } from 'react';
import { IconClose, IconChevronRight } from './icons.jsx';

export default function BrowseMenuSheet({ open, onClose, categories, counts, onPick }) {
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
    <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true" aria-label="Browse Menu">
      <button type="button" aria-label="Close menu" className="absolute inset-0 bg-black/45" onClick={onClose} tabIndex={-1} />
      <div className="relative w-full bg-cream rounded-t-[28px] max-h-[88vh] overflow-y-auto pb-[env(safe-area-inset-bottom)]">
        <div className="sticky top-0 bg-cream px-5 pt-3 pb-3 border-b border-hairline flex items-center justify-between">
          <span className="w-10 h-1.5 rounded-full bg-hairline mx-auto absolute left-1/2 -translate-x-1/2 top-2" aria-hidden="true" />
          <h2 className="font-display font-extrabold text-[24px] text-ink pt-2">Browse Menu</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-10 h-10 rounded-full bg-white border border-hairline grid place-items-center text-ink hover:bg-mint"
          >
            <IconClose />
          </button>
        </div>

        <ul className="px-4 py-3 space-y-2">
          {categories.map((cat) => (
            <li key={cat.id}>
              <button
                type="button"
                onClick={() => onPick(cat.id)}
                className="w-full bg-white rounded-[16px] shadow-card px-4 flex items-center gap-3.5 text-left hover:bg-mint/50 transition-colors h-[66px]"
              >
                <span className="w-[38px] h-[38px] rounded-[12px] bg-mint grid place-items-center text-xl shrink-0" aria-hidden="true">
                  {cat.emoji || '🍽️'}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium text-[17px] text-ink truncate">{cat.name}</span>
                  <span className="block text-muted text-xs mt-0.5">{counts[cat.id] || 0} items</span>
                </span>
                <IconChevronRight className="w-5 h-5 text-muted shrink-0" />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

// CategoryChips — horizontal sticky chip bar with scroll-spy (section 4.3.6).
// Tapping a chip smooth-scrolls to the section; the active chip follows the
// section currently in view and auto-scrolls to stay visible.

import { useEffect, useRef } from 'react';

export default function CategoryChips({ categories, activeId, onPick, visible = true }) {
  const barRef = useRef(null);

  // Keep the active chip in view inside the horizontal bar. Scroll ONLY the
  // bar itself (scrollIntoView would also scroll the whole page).
  useEffect(() => {
    const bar = barRef.current;
    if (!activeId || !bar) return;
    const el = bar.querySelector(`[data-chip="${activeId}"]`);
    if (!el) return;
    const left = el.offsetLeft - bar.clientWidth / 2 + el.clientWidth / 2;
    bar.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
  }, [activeId]);

  if (!visible) return null;

  return (
    <div
      ref={barRef}
      role="tablist"
      aria-label="Menu categories"
      className="sticky top-20 z-30 -mx-4 px-4 pt-3 pb-2.5 bg-cream border-b border-hairline overflow-x-auto scrollbar-none"
    >
      <div className="flex gap-2 w-max">
        <button
          type="button"
          role="tab"
          data-chip="all"
          aria-selected={activeId === 'all'}
          onClick={() => onPick('all')}
          className={`h-11 rounded-full px-5 text-[15px] font-semibold border transition-colors whitespace-nowrap ${
            activeId === 'all' ? 'bg-primary text-white border-primary font-bold' : 'bg-white text-ink border-hairline'
          }`}
        >
          All
        </button>
        {categories.map((c) => (
          <button
            key={c.id}
            type="button"
            role="tab"
            data-chip={c.id}
            aria-selected={activeId === c.id}
            onClick={() => onPick(c.id)}
            className={`h-11 rounded-full px-5 text-[15px] font-semibold border whitespace-nowrap transition-colors ${
              activeId === c.id ? 'bg-primary text-white border-primary font-bold' : 'bg-white text-ink border-hairline'
            }`}
          >
            {c.name}
          </button>
        ))}
      </div>
    </div>
  );
}

// CategoryChips — horizontal sticky chip bar with scroll-spy (section 4.3.6).
// Tapping a chip smooth-scrolls to the section; the active chip follows the
// section currently in view and auto-scrolls to stay visible.

import { useEffect, useRef } from 'react';

export default function CategoryChips({ categories, activeId, onPick, visible = true }) {
  const barRef = useRef(null);

  // Keep the active chip in view inside the horizontal bar.
  useEffect(() => {
    if (!activeId || !barRef.current) return;
    const el = barRef.current.querySelector(`[data-chip="${activeId}"]`);
    if (el && el.scrollIntoView) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
  }, [activeId]);

  if (!visible) return null;

  return (
    <div
      ref={barRef}
      role="tablist"
      aria-label="Menu categories"
      className="sticky top-16 z-30 -mx-4 px-4 py-3 bg-cream/95 backdrop-blur overflow-x-auto scrollbar-none"
    >
      <div className="flex gap-2 w-max">
        <button
          type="button"
          role="tab"
          data-chip="all"
          aria-selected={activeId === 'all'}
          onClick={() => onPick('all')}
          className={`min-h-[40px] rounded-full px-5 text-sm font-extrabold border-2 transition-colors ${
            activeId === 'all' ? 'bg-primary text-white border-primary' : 'bg-white text-muted border-hairline'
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
            className={`min-h-[40px] rounded-full px-5 text-sm font-extrabold border-2 whitespace-nowrap transition-colors ${
              activeId === c.id ? 'bg-primary text-white border-primary' : 'bg-white text-muted border-hairline'
            }`}
          >
            {c.name}
          </button>
        ))}
      </div>
    </div>
  );
}

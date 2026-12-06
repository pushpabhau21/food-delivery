// KitchenCarousel — "REAL FOOD • REAL TASTE" / "Fresh from our kitchen"
// swipeable image carousel with bottom-left captions and white pill dots
// (section 4.3.3).

import { useState } from 'react';
import { useSettings } from '../context/SettingsContext.jsx';

export default function KitchenCarousel() {
  const { settings } = useSettings();
  const slides = settings?.storefront?.carouselSlides || [];
  const [index, setIndex] = useState(0);

  if (slides.length === 0) return null;

  function onScroll(e) {
    const el = e.currentTarget;
    const i = Math.round(el.scrollLeft / (el.clientWidth * 0.85));
    setIndex(Math.max(0, Math.min(slides.length - 1, i)));
  }

  return (
    <section aria-label="Fresh from our kitchen">
      <div className="flex items-end justify-between gap-3 mb-3">
        <div>
          <p className="text-[11px] font-extrabold tracking-[0.2em] text-primary uppercase">Real food • Real taste</p>
          <h2 className="font-display font-extrabold text-[24px] text-ink mt-0.5">Fresh from our kitchen</h2>
        </div>
        <span className="text-muted text-sm font-bold whitespace-nowrap">Swipe →</span>
      </div>

      <div
        className="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-2 -mx-4 px-4 scrollbar-none"
        onScroll={onScroll}
        tabIndex={0}
        role="region"
        aria-label="Kitchen photos, scrollable"
      >
        {slides.map((s, i) => (
          <figure
            key={s.id || i}
            className="relative w-[300px] sm:w-[520px] shrink-0 snap-start rounded-[30px] overflow-hidden shadow-card bg-deep aspect-[16/9] sm:aspect-[2.6/1]"
          >
            <img
              src={s.image}
              alt={s.title || `Kitchen photo ${i + 1}`}
              width={320}
              height={240}
              loading="lazy"
              decoding="async"
              className="w-full h-full object-cover"
            />
            <figcaption className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-black/80 to-transparent text-white">
              <p className="font-display font-bold text-[20px] sm:text-[24px] leading-tight">{s.title}</p>
              <p className="text-white/85 text-[13px] mt-0.5 truncate">{s.subtitle}</p>
            </figcaption>
          </figure>
        ))}
      </div>

      <div className="flex justify-end gap-1.5 mt-2" aria-hidden="true">
        {slides.map((s, i) => (
          <span key={s.id || i} className={`rounded-full transition-all ${i === index ? 'w-9 h-[6px] bg-primary' : 'w-2 h-2 bg-hairline'}`} />
        ))}
      </div>
    </section>
  );
}

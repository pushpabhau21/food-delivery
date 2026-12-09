// HeroSlider — rounded 28px card, dark gradient overlay, 3 admin-editable
// slides, dot indicators (active = longer white pill), auto-advance 5 s,
// swipe supported, pause on touch (section 4.3.1).

import { useCallback, useEffect, useRef, useState } from 'react';
import Logo from './Logo.jsx';
import { useSettings } from '../context/SettingsContext.jsx';
import { buildWhatsAppLink } from '../lib/whatsapp.js';

export default function HeroSlider({ onOrderNow }) {
  const { settings } = useSettings();
  const slides = settings?.storefront?.heroSlides || [];
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchX = useRef(null);

  const count = slides.length;
  const go = useCallback((i) => setIndex(((i % count) + count) % count), [count]);

  useEffect(() => {
    if (count <= 1 || paused) return undefined;
    const t = window.setInterval(() => setIndex((i) => (i + 1) % count), 5000);
    return () => window.clearInterval(t);
  }, [count, paused]);

  if (count === 0) return null;
  const slide = slides[Math.min(index, count - 1)];

  const waLink = buildWhatsAppLink(settings?.contact?.whatsappNumber, 'Hello Daily Healthy Kitchen!');

  return (
    <div
      className="relative rounded-[30px] overflow-hidden shadow-card bg-deep aspect-[4/3] sm:aspect-[21/10] lg:aspect-[21/9]"
      onTouchStart={(e) => {
        touchX.current = e.touches[0].clientX;
        setPaused(true);
      }}
      onTouchEnd={(e) => {
        if (touchX.current != null) {
          const dx = e.changedTouches[0].clientX - touchX.current;
          if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1));
        }
        touchX.current = null;
        window.setTimeout(() => setPaused(false), 4000);
      }}
      aria-roledescription="carousel"
      aria-label="Promotions"
    >
      {/* Images: above-the-fold hero loads eagerly */}
      {slides.map((s, i) => (
        <img
          key={s.id || i}
          src={s.image}
          alt={i === index ? s.heading || 'Daily Healthy Kitchen' : ''}
          width={1240}
          height={560}
          loading={i === 0 ? 'eager' : 'lazy'}
          decoding="async"
          fetchpriority={i === 0 ? 'high' : undefined}
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-500 ${
            i === index ? 'opacity-100' : 'opacity-0'
          }`}
          aria-hidden={i !== index}
        />
      ))}
      <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/45 to-black/10" aria-hidden="true" />

      <div className="relative h-full flex flex-col justify-end sm:justify-center gap-2.5 sm:gap-3 p-5 sm:p-10 max-w-2xl text-white">
        <div className="w-14 h-14 sm:w-20 sm:h-20 rounded-[18px] bg-white grid place-items-center overflow-hidden shrink-0">
          <Logo size={80} alt="Daily Healthy Kitchen" className="!w-full !h-full" />
        </div>
        <h1 className="font-display font-extrabold text-[28px] sm:text-[46px] leading-[1.08] drop-shadow">{slide.heading}</h1>
        <p className="text-white/90 text-sm sm:text-lg">{slide.subText}</p>
        <div className="flex flex-wrap gap-3 mt-2">
          <button
            type="button"
            onClick={onOrderNow}
            className="rounded-[14px] bg-white text-deep font-extrabold text-sm uppercase tracking-wide px-6 h-[52px] inline-flex items-center hover:bg-mint transition-colors"
          >
            {slide.primaryCta || 'ORDER NOW'}
          </button>
          <a
            href={waLink}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-[14px] bg-white/15 border border-white/30 text-white font-extrabold text-sm uppercase tracking-wide px-6 h-[52px] inline-flex items-center hover:bg-white/25 transition-colors backdrop-blur-sm"
          >
            {slide.secondaryCta || 'CONTACT US'}
          </a>
        </div>
      </div>

      {/* Dot indicators — active dot is a longer white pill */}
      <div className="absolute bottom-4 right-5 flex items-center gap-1.5" role="tablist" aria-label="Slides">
        {slides.map((s, i) => (
          <button
            key={s.id || i}
            type="button"
            role="tab"
            aria-selected={i === index}
            aria-label={`Slide ${i + 1}`}
            onClick={() => go(i)}
            className={`rounded-full transition-all ${
              i === index ? 'w-9 h-[6px] bg-white' : 'w-2 h-2 bg-white/50 hover:bg-white/80'
            }`}
          />
        ))}
      </div>
    </div>
  );
}

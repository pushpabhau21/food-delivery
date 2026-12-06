// CategorySection — one white rounded card per category: green header band
// with name + "N items" and the rounded-square image, then numbered rows.

import { useState } from 'react';
import ItemRow from './ItemRow.jsx';
import { resolveCategoryImage } from '../services/imageService.js';

export default function CategorySection({ category, items, sectionRef }) {
  const [imgFailed, setImgFailed] = useState(false);
  const src = imgFailed ? '/images/placeholder.jpg' : resolveCategoryImage(category);

  return (
    <section
      ref={sectionRef}
      id={`cat-${category.id}`}
      aria-label={category.name}
      className="bg-white rounded-[28px] shadow-card p-3 sm:p-3.5 scroll-mt-[156px]"
    >
      <header className="bg-primary text-white px-5 py-5 flex items-center justify-between gap-4 rounded-[22px] min-h-[120px] sm:h-[170px]">
        <div className="min-w-0">
          <h2 className="font-display font-extrabold text-[22px] sm:text-[28px] leading-tight">
            {category.name}
          </h2>
          <p className="text-white/80 text-[12px] mt-1">{items.length} Items</p>
        </div>
        <img
          src={src}
          alt={`${category.name} photo`}
          width={140}
          height={140}
          loading="lazy"
          decoding="async"
          onError={() => setImgFailed(true)}
          className="w-24 h-24 sm:w-[140px] sm:h-[140px] rounded-[22px] object-cover border border-white/40 shrink-0"
        />
      </header>
      <ul>
        {items.map((item, i) => (
          <ItemRow key={item.id} item={item} index={i + 1} />
        ))}
      </ul>
    </section>
  );
}

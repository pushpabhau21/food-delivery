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
      className="bg-white rounded-3xl shadow-card overflow-hidden scroll-mt-32"
    >
      <header className="bg-primary text-white px-5 py-4 flex items-center justify-between gap-4 rounded-b-[20px]">
        <div className="min-w-0">
          <h2 className="font-display font-extrabold text-lg sm:text-xl uppercase tracking-wide truncate">
            {category.name}
          </h2>
          <p className="text-white/80 text-xs font-semibold mt-0.5">{items.length} items</p>
        </div>
        <img
          src={src}
          alt=""
          width={72}
          height={72}
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-2xl object-cover border-2 border-white/40 shrink-0"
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

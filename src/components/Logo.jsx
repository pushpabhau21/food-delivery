// Logo — the circular badge with a dark ring (section 3.1).
// Falls back to a drawn badge until the owner drops the real logo.png in.

import { useState } from 'react';
import { BRAND_IMAGES } from '../data/defaultImages.js';

export default function Logo({ size = 40, className = '', alt = 'Daily Healthy Kitchen logo' }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    // Vector fallback so the layout never breaks before images arrive.
    return (
      <span
        className={`inline-grid place-items-center rounded-full bg-mint border-[3px] border-deep font-display font-extrabold text-deep shrink-0 ${className}`}
        style={{ width: size, height: size, fontSize: Math.round(size * 0.34) }}
        aria-label={alt}
        role="img"
      >
        DHK
      </span>
    );
  }

  return (
    <img
      src={BRAND_IMAGES.logo}
      alt={alt}
      width={size}
      height={size}
      decoding="async"
      onError={() => setFailed(true)}
      className={`rounded-full object-cover shrink-0 ${className}`}
      style={{ width: size, height: size }}
    />
  );
}

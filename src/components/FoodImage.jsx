// FoodImage — the single <img> used for dish / category photos.
//
// Guarantees the display rules in one place:
//   • loading="lazy" (eager only for above-the-fold images such as the hero),
//     decoding="async";
//   • explicit width/height so the layout never jumps;
//   • alt text (dish name) — pass alt="" only for purely decorative images;
//   • object-fit: cover comes from the caller's className, unchanged design;
//   • on error → the existing neutral placeholder (cream box + plate icon),
//     never a broken-image icon and never a blank page.

import { useEffect, useState } from 'react';
import { IMAGE_PLACEHOLDER } from '../data/defaultImages.js';

export default function FoodImage({
  src,
  alt,
  width,
  height,
  eager = false,
  className = '',
  ...rest
}) {
  const [failed, setFailed] = useState(false);

  // A new URL deserves a fresh chance (e.g. admin edits the photo).
  useEffect(() => {
    setFailed(false);
  }, [src]);

  return (
    <img
      src={failed || !src ? IMAGE_PLACEHOLDER : src}
      alt={alt}
      width={width}
      height={height}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      onError={() => setFailed(true)}
      className={className}
      {...rest}
    />
  );
}

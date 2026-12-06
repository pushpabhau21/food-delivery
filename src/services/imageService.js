// imageService — decides which photo to show for an item or a category.
//
// Two kinds of sources are supported (Spark plan: no uploads):
//   • https://…      — an owner-pasted URL (Firebase Storage is NOT used)
//   • /images/…      — a photo bundled in public/images/ (menu/, categories/)
//
// Resolution order stays exactly as before:
//   item.image → category.image → /images/placeholder.jpg
// The UI adds an onError fallback to the same placeholder for dead URLs.

import { validateHttpsUrl } from '../lib/validators.js';
import { IMAGE_PLACEHOLDER, isSupportedImageSource } from '../data/defaultImages.js';

/**
 * Validate an image URL the admin entered: https:// URL or /images/… path.
 * @returns {string|null} error message or null when OK (empty string allowed)
 */
export function validateImageUrl(url) {
  const v = String(url || '').trim();
  if (v === '') return null;
  if (isSupportedImageSource(v)) return null;
  // Give the https:// hint for anything that is not a bundled path.
  if (v.startsWith('/images/')) return 'Image must end in .jpg, .jpeg, .png, .webp, .avif or .svg';
  return validateHttpsUrl(v) || 'Use an https:// link or an /images/… path';
}

/** Where an item's photo comes from: item image → category image → placeholder. */
export function resolveItemImage(item, category) {
  if (isSupportedImageSource(item?.image)) return String(item.image).trim();
  if (isSupportedImageSource(category?.image)) return String(category.image).trim();
  return IMAGE_PLACEHOLDER;
}

export function resolveCategoryImage(category) {
  if (isSupportedImageSource(category?.image)) return String(category.image).trim();
  return IMAGE_PLACEHOLDER;
}

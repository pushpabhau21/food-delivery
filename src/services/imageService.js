// imageService — today: an admin pastes an https:// URL (no uploads on Spark).
// After the Blaze upgrade this is the single place to swap in Cloud Storage
// uploads (see docs/BLAZE_UPGRADE.md).

import { validateHttpsUrl } from '../lib/validators.js';

/**
 * Validate an image URL the admin entered.
 * @returns {string|null} error message or null when OK (empty string allowed)
 */
export function validateImageUrl(url) {
  return validateHttpsUrl(url);
}

/** Where an item's photo comes from: item image → category image → placeholder. */
export function resolveItemImage(item, category) {
  if (item?.image && /^https:\/\//.test(item.image)) return item.image;
  if (category?.image) return category.image;
  return '/images/placeholder.jpg';
}

export function resolveCategoryImage(category) {
  if (category?.image) return category.image;
  return '/images/placeholder.jpg';
}

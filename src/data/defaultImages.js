// defaultImages — the bundled food photos that ship with the app.
//
// HOW THIS FITS THE EXISTING DATA MODEL
// -------------------------------------
// The menu lives in ONE Firestore document (`menu/current`). Every item and
// category already has an `image` field (no new schema is invented here):
//
//   item.image      → https://… OR /images/…   (owner-set)
//   category.image  → https://… OR /images/…   (owner-set)
//
// This module only *provides values* for those same fields:
//   • the seed menu (src/data/seedMenu.js) gets photos on first load;
//   • an existing live menu gets them through Admin → Menu → “Apply default
//     images”, which fills ONLY empty / placeholder images (see
//     applyDefaultImages below) and uses the normal saveMenu() transaction.
//
// Files live in public/images/ and are addressed with site-relative URLs
// (/images/…), so they work on Firebase Hosting and in the emulator alike.
// Every path below is checked by src/lib/__tests__/defaultImages.test.js —
// a typo can never ship a broken image.

/** Neutral cream "plate" box used whenever a photo is missing or fails. */
export const IMAGE_PLACEHOLDER = '/images/placeholder.jpg';

/** Brand assets (logo + favicons). PNG so browsers render them sharply.
 *  The -v2 files are the new Daily Healthy Kitchen badge; the old logo.png /
 *  favicon.png / apple-touch-icon.png stay in public/images/brand because
 *  /images/** is served with a 1-year immutable cache — existing visitors
 *  would otherwise keep seeing the old logo for a year. */
export const BRAND_IMAGES = {
  logo: '/images/brand/logo-v2.png',
  favicon: '/images/brand/favicon-v2.png',
  appleTouchIcon: '/images/brand/apple-touch-icon-v2.png',
};

/**
 * Dish photos, keyed by the EXISTING item id
 * (`<category-slug>-<item-name-slug>`, see itemId() in seedMenu.js).
 * Only dishes we have a real photo for are listed — nothing is guessed.
 */
export const DEFAULT_MENU_IMAGES = {
  'fresh-pizza-cheese-pizza': '/images/menu/cheese-pizza.webp',
  'fresh-pizza-farm-fresh-pizza': '/images/menu/farm-fresh-pizza.webp',
  'fresh-pizza-sweet-corn-pizza': '/images/menu/sweet-corn-pizza.webp',
  'fresh-pizza-paneer-tikka-pizza': '/images/menu/paneer-tikka-pizza.webp',
  'jambo-wheat-grill-sandwich-veg-cheese-grill-sandwich': '/images/menu/veg-cheese-grill-sandwich.webp',
  'jambo-wheat-grill-sandwich-bombay-sandwich': '/images/menu/bombay-sandwich.webp',
  'wheat-jambo-burger-fresh-paneer-burger': '/images/menu/fresh-paneer-burger.webp',
  'super-healthy-tacos-paneer-tacos': '/images/menu/paneer-tacos.webp',
  'wheat-subway-sandwich-paneer-subway': '/images/menu/paneer-subway.webp',
  'wrap-paneer-tikka-wrap': '/images/menu/paneer-tikka-wrap.webp',
  'healthy-pasta-white-sauce-pasta': '/images/menu/healthy-pasta.webp',
  'burrito-bowl-burrito-bowl': '/images/menu/burrito-bowl.webp',
  'healthy-chaat-mix-chaat': '/images/menu/mix-chaat.webp',
  'wheat-garlic-bread-cheese-garlic-bread': '/images/menu/cheese-garlic-bread.webp',
  'open-toast-avocado-toast': '/images/menu/avocado-toast.webp',
  'nachos-cheese-nachos': '/images/menu/cheese-nachos.webp',
  'healthy-momos-veg-wheat-momos': '/images/menu/veg-momos.webp',
  'healthy-special-paneer-quesadilla': '/images/menu/paneer-quesadilla.webp',
  'mojito-classic-mojito': '/images/menu/mojito.webp',
  'fruit-salad-mix-fruit-salad': '/images/menu/fruit-salad.webp',
  'dessert-fruit-cream': '/images/menu/dessert.webp',
};

/** Category header photos, keyed by the existing category id (= slug). */
export const DEFAULT_CATEGORY_IMAGES = {
  'fresh-pizza': '/images/categories/fresh-pizza.webp',
  'jambo-wheat-grill-sandwich': '/images/categories/jambo-wheat-grill-sandwich.webp',
  'wheat-jambo-burger': '/images/categories/wheat-jambo-burger.webp',
  'super-healthy-tacos': '/images/categories/super-healthy-tacos.webp',
  'wheat-subway-sandwich': '/images/categories/wheat-subway-sandwich.webp',
  wrap: '/images/categories/wrap.webp',
  'healthy-pasta': '/images/categories/healthy-pasta.webp',
  'burrito-bowl': '/images/categories/burrito-bowl.webp',
  'healthy-chaat': '/images/categories/healthy-chaat.webp',
  'wheat-garlic-bread': '/images/categories/wheat-garlic-bread.webp',
  'open-toast': '/images/categories/open-toast.webp',
  nachos: '/images/categories/nachos.webp',
  'healthy-momos': '/images/categories/healthy-momos.webp',
  'healthy-special': '/images/categories/healthy-special.webp',
  'milk-shake': '/images/categories/milk-shake.webp',
  mojito: '/images/categories/mojito.webp',
  'jain-special': '/images/categories/jain-special.webp',
  'hot-and-cold': '/images/categories/hot-and-cold.webp',
  dessert: '/images/categories/dessert.webp',
  'organic-cold-press-juice': '/images/categories/organic-cold-press-juice.webp',
  'fruit-salad': '/images/categories/fruit-salad.webp',
};

const IMAGE_FILE_RE = /\.(png|jpe?g|webp|avif|gif|svg)$/i;

/**
 * True when a value is an image source this app can display:
 * an https:// URL (owner-pasted) or a site-relative /images/… path (bundled).
 */
export function isSupportedImageSource(value) {
  const v = String(value || '').trim();
  if (!v) return false;
  if (v.startsWith('/images/')) return IMAGE_FILE_RE.test(v);
  return /^https:\/\//i.test(v);
}

/** Empty, or one of the neutral placeholder files → safe to replace. */
export function isPlaceholderImage(value) {
  const v = String(value || '').trim();
  if (v === '') return true;
  return /\/images\/placeholder\.(png|jpe?g|webp)$/i.test(v);
}

/**
 * The legacy bundled category art (`/images/category-<own-slug>.jpg`) is a
 * generated text tile that shipped with the seed — it is not an owner choice,
 * so it may be replaced by a real photo.
 */
export function isLegacyCategoryPlaceholder(value, categoryId) {
  const v = String(value || '').trim();
  if (!categoryId) return false;
  return v === `/images/category-${categoryId}.jpg` || v === `/images/category-${categoryId}.webp`;
}

/** Photo for an item id, or null when we have none (fall back to category). */
export function defaultItemImage(item) {
  if (!item) return null;
  return DEFAULT_MENU_IMAGES[item.id] || null;
}

/** Photo for a category id, or null when we have none. */
export function defaultCategoryImage(category) {
  if (!category) return null;
  return DEFAULT_CATEGORY_IMAGES[category.id] || DEFAULT_CATEGORY_IMAGES[category.slug] || null;
}

/**
 * Fill in the bundled photos for an existing menu document WITHOUT touching
 * anything the owner set. Returns a new menu object plus a report:
 *
 *   { menu, itemCount, categoryCount, itemNames, categoryNames }
 *
 * Rules:
 *   • item.image is filled only when it is empty or the neutral placeholder;
 *   • category.image is filled only when empty, the neutral placeholder, or the
 *     legacy generated tile for that same category;
 *   • an owner-set https:// URL or any other /images/… path is never modified.
 *
 * Pure function (no Firestore) so it is unit-tested and so the caller can save
 * the result with the existing menu save function.
 */
export function applyDefaultImages(menu) {
  if (!menu || !Array.isArray(menu.items)) {
    return { menu, itemCount: 0, categoryCount: 0, itemNames: [], categoryNames: [] };
  }

  const itemNames = [];
  const categoryNames = [];

  const items = menu.items.map((item) => {
    const photo = defaultItemImage(item);
    if (!photo || !isPlaceholderImage(item.image)) return item;
    itemNames.push(item.name);
    return { ...item, image: photo };
  });

  const categories = (menu.categories || []).map((cat) => {
    const photo = defaultCategoryImage(cat);
    const replaceable =
      isPlaceholderImage(cat.image) || isLegacyCategoryPlaceholder(cat.image, cat.id || cat.slug);
    if (!photo || !replaceable) return cat;
    categoryNames.push(cat.name);
    return { ...cat, image: photo };
  });

  return {
    menu: { ...menu, items, categories },
    itemCount: itemNames.length,
    categoryCount: categoryNames.length,
    itemNames,
    categoryNames,
  };
}

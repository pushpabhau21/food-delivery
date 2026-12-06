// Guards the bundled photos: every /images/… path the app can reference must
// exist in public/images/ (so a typo or a missing file can never ship a broken
// image), plus the "Apply default images" rules.

import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  BRAND_IMAGES,
  DEFAULT_CATEGORY_IMAGES,
  DEFAULT_MENU_IMAGES,
  IMAGE_PLACEHOLDER,
  applyDefaultImages,
  isLegacyCategoryPlaceholder,
  isPlaceholderImage,
  isSupportedImageSource,
} from '../../data/defaultImages.js';
import { buildSeedMenu, SEED_ITEMS, SEED_CATEGORIES_FULL } from '../../data/seedMenu.js';
import { buildSeedSettings } from '../../data/seedSettings.js';

// Repository root, resolved from this test file (no reliance on the CWD).
const ROOT_DIR = fileURLToPath(new URL('../../../', import.meta.url));
const PUBLIC_DIR = join(ROOT_DIR, 'public');

/** Map an /images/… URL to its file in public/. */
function fileFor(url) {
  return join(PUBLIC_DIR, url.replace(/^\//, ''));
}

const settings = buildSeedSettings();
const settingsImages = [
  ...(settings.storefront?.heroSlides || []).map((s) => s.image),
  ...(settings.storefront?.carouselSlides || []).map((s) => s.image),
].filter(Boolean);

describe('bundled image files', () => {
  const paths = [
    IMAGE_PLACEHOLDER,
    ...Object.values(BRAND_IMAGES),
    ...Object.values(DEFAULT_MENU_IMAGES),
    ...Object.values(DEFAULT_CATEGORY_IMAGES),
    // every path the seed menu writes into Firestore
    ...SEED_CATEGORIES_FULL.map((c) => c.image),
    ...SEED_ITEMS.map((i) => i.image).filter(Boolean),
    // the hero + kitchen carousel banners the default settings point at
    ...settingsImages,
  ];

  it('uses site-relative /images/… paths only', () => {
    for (const url of paths) {
      expect(url.startsWith('/images/'), `${url} must start with /images/`).toBe(true);
      expect(url).toMatch(/\.(png|jpe?g|webp|avif|gif|svg)$/i);
    }
  });

  it('has a real file on disk for every referenced path', () => {
    const missing = [...new Set(paths)].filter((url) => !existsSync(fileFor(url)));
    expect(missing).toEqual([]);
  });

  it('has the brand icons the HTML shell points at', () => {
    for (const url of [BRAND_IMAGES.logo, BRAND_IMAGES.favicon, BRAND_IMAGES.appleTouchIcon]) {
      expect(existsSync(fileFor(url)), `${url} is missing`).toBe(true);
    }
  });

  it('keeps uppercase letters, spaces and non-ASCII out of shipped file names', () => {
    const bad = [];
    const walk = (dir) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (!/^[a-z0-9][a-z0-9._-]*$/.test(entry.name)) bad.push(full.replace(PUBLIC_DIR, ''));
      }
    };
    walk(join(PUBLIC_DIR, 'images'));
    expect(bad).toEqual([]);
  });
});

describe('default image wiring', () => {
  it('keys every bundled dish photo by an existing item id', () => {
    const ids = new Set(SEED_ITEMS.map((i) => i.id));
    const unknown = Object.keys(DEFAULT_MENU_IMAGES).filter((id) => !ids.has(id));
    expect(unknown).toEqual([]);
  });

  it('keys every bundled category photo by an existing category id', () => {
    const ids = new Set(SEED_CATEGORIES_FULL.map((c) => c.id));
    const unknown = Object.keys(DEFAULT_CATEGORY_IMAGES).filter((id) => !ids.has(id));
    expect(unknown).toEqual([]);
  });

  it('puts the bundled photos into the seed menu\u2019s existing image field', () => {
    const menu = buildSeedMenu();
    const cheese = menu.items.find((i) => i.id === 'fresh-pizza-cheese-pizza');
    expect(cheese.image).toBe('/images/menu/cheese-pizza.webp');
    expect(menu.categories.find((c) => c.id === 'fresh-pizza').image).toBe('/images/categories/fresh-pizza.webp');
    // Dishes without a real photo keep an empty image and use the category one.
    const plain = menu.items.find((i) => i.id === 'fresh-pizza-capsicum-pizza');
    expect(plain.image).toBe('');
  });
});

describe('image source helpers', () => {
  it('accepts https URLs and /images/… paths, rejects the rest', () => {
    expect(isSupportedImageSource('https://example.com/a.jpg')).toBe(true);
    expect(isSupportedImageSource('/images/menu/cheese-pizza.webp')).toBe(true);
    expect(isSupportedImageSource('javascript:alert(1)')).toBe(false);
    expect(isSupportedImageSource('http://insecure.example/a.jpg')).toBe(false);
    expect(isSupportedImageSource('/images/not-an-image')).toBe(false);
    expect(isSupportedImageSource('')).toBe(false);
  });

  it('treats empty and the neutral placeholder as replaceable', () => {
    expect(isPlaceholderImage('')).toBe(true);
    expect(isPlaceholderImage('/images/placeholder.jpg')).toBe(true);
    expect(isPlaceholderImage('/images/menu/cheese-pizza.webp')).toBe(false);
    expect(isPlaceholderImage('https://example.com/p.jpg')).toBe(false);
  });

  it('recognises the legacy generated category tile', () => {
    expect(isLegacyCategoryPlaceholder('/images/category-fresh-pizza.jpg', 'fresh-pizza')).toBe(true);
    expect(isLegacyCategoryPlaceholder('/images/category-wrap.jpg', 'fresh-pizza')).toBe(false);
    expect(isLegacyCategoryPlaceholder('', 'fresh-pizza')).toBe(false);
  });
});

describe('applyDefaultImages', () => {
  const menu = {
    version: 3,
    items: [
      { id: 'fresh-pizza-cheese-pizza', categoryId: 'fresh-pizza', name: 'Cheese Pizza', image: '' },
      {
        id: 'fresh-pizza-farm-fresh-pizza',
        categoryId: 'fresh-pizza',
        name: 'Farm Fresh Pizza',
        image: '/images/placeholder.jpg',
      },
      {
        id: 'fresh-pizza-sweet-corn-pizza',
        categoryId: 'fresh-pizza',
        name: 'Sweet Corn Pizza',
        image: 'https://owner.example/my-sweet-corn.jpg',
      },
      {
        id: 'fresh-pizza-paneer-tikka-pizza',
        categoryId: 'fresh-pizza',
        name: 'Paneer Tikka Pizza',
        image: '/images/owner/paneer-tikka.jpg',
      },
      { id: 'fresh-pizza-capsicum-pizza', categoryId: 'fresh-pizza', name: 'Capsicum Pizza', image: '' },
    ],
    categories: [
      { id: 'fresh-pizza', name: 'Fresh Pizza', image: '/images/category-fresh-pizza.jpg' },
      { id: 'wrap', name: 'Wrap', image: 'https://owner.example/wrap.jpg' },
      { id: 'dessert', name: 'Dessert', image: '' },
      { id: 'unbundled-category', name: 'No Photo Yet', image: '' },
    ],
  };

  const result = applyDefaultImages(menu);

  it('fills empty and placeholder images only', () => {
    const byId = Object.fromEntries(result.menu.items.map((i) => [i.id, i]));
    expect(byId['fresh-pizza-cheese-pizza'].image).toBe('/images/menu/cheese-pizza.webp');
    expect(byId['fresh-pizza-farm-fresh-pizza'].image).toBe('/images/menu/farm-fresh-pizza.webp');
    expect(result.itemCount).toBe(2);
  });

  it('never overwrites an owner-set image', () => {
    const byId = Object.fromEntries(result.menu.items.map((i) => [i.id, i]));
    expect(byId['fresh-pizza-sweet-corn-pizza'].image).toBe('https://owner.example/my-sweet-corn.jpg');
    expect(byId['fresh-pizza-paneer-tikka-pizza'].image).toBe('/images/owner/paneer-tikka.jpg');
    // Capsicum Pizza has no bundled photo, so it is left untouched.
    expect(byId['fresh-pizza-capsicum-pizza'].image).toBe('');
  });

  it('replaces the legacy category tile but keeps owner category photos', () => {
    const byId = Object.fromEntries(result.menu.categories.map((c) => [c.id, c]));
    expect(byId['fresh-pizza'].image).toBe('/images/categories/fresh-pizza.webp');
    expect(byId.wrap.image).toBe('https://owner.example/wrap.jpg');
    expect(byId.dessert.image).toBe('/images/categories/dessert.webp');
    // A category with no bundled photo is left exactly as it was.
    expect(byId['unbundled-category'].image).toBe('');
    expect(result.categoryCount).toBe(2);
  });

  it('does not mutate the input menu (safe to hand to saveMenu)', () => {
    expect(menu.items[0].image).toBe('');
    expect(menu.categories[0].image).toBe('/images/category-fresh-pizza.jpg');
    expect(result.menu.version).toBe(3);
  });

  it('reports nothing to do when everything is already set', () => {
    const again = applyDefaultImages(result.menu);
    expect(again.itemCount).toBe(0);
    expect(again.categoryCount).toBe(0);
  });
});

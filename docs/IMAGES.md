# Food photos (public/images)

Everything the storefront shows lives in `public/images/` and is addressed with
site-relative URLs (`/images/...`), so it works on Firebase Hosting, on the
emulator and in `vite preview` without any Firebase Storage (Spark plan).

```
public/images/
  menu/          dish photos          /images/menu/<dish>.webp        (≤ 800 px, q80, < 120 KB)
  categories/    category header art  /images/categories/<slug>.webp  (≤ 700 px, q80)
  brand/         logo + favicons      /images/brand/logo.png, favicon.png, apple-touch-icon.png
  hero-1..3.jpg  hero banners         /images/hero-N.jpg               (1600×900, q80)
  carousel-1..7.jpg  kitchen carousel /images/carousel-N.jpg           (1000×620, q78)
  placeholder.jpg  neutral fallback   /images/placeholder.jpg
```

`hero-*.jpg` and `carousel-*.jpg` keep their original file names **on purpose**:
the live `settings/store` document in Firestore points at those exact URLs, so
replacing the file content updates the live site without any data migration.

## Where the paths are wired

| What | File | Field |
| --- | --- | --- |
| Dish photo | `src/data/defaultImages.js` → `DEFAULT_MENU_IMAGES` | item `image` (existing field) |
| Category photo | `src/data/defaultImages.js` → `DEFAULT_CATEGORY_IMAGES` | category `image` (existing field) |
| Logo / favicon | `src/data/defaultImages.js` → `BRAND_IMAGES` | `Logo.jsx`, `index.html` |
| Banners | `src/data/seedSettings.js` | `storefront.heroSlides[].image`, `storefront.carouselSlides[].image` |

No new Firestore field is introduced. Items without a photo keep `image: ''`
and fall back to their category photo, then to `/images/placeholder.jpg`.

## Adding or replacing a photo

1. Put the original in `tools/image-sources/<menu|categories|brand|hero|carousel>/`
   (that folder is git-ignored — originals are never committed).
2. `npm run images:optimize` — writes the optimised WebP/JPEG into `public/images/`.
3. If the file name changes, point the existing `image` field at the new path:
   * seed: `src/data/defaultImages.js` (dish/category keys are the existing ids);
   * live menu: Admin → Menu → edit the item/category (any `https://` link or
     `/images/...` path is accepted, with a live preview), or use
     **Apply default images** to fill the bundled photos into empty items;
   * banners: Admin → Settings → Storefront slides.

### Important: cached images are immutable

`firebase.json` serves `/images/**` with
`Cache-Control: public, max-age=31536000, immutable`. Browsers will keep a file
for a year, so **when you replace a photo, give the new file a new name** and
update the `image` field (e.g. `cheese-pizza.webp` → `cheese-pizza-2.webp`).
Overwriting an existing name is only safe before the new header is deployed.

## Display rules

All food photos go through `src/components/FoodImage.jsx` (or the same rules
inline): `loading="lazy"` (the first hero slide is `eager`), `decoding="async"`,
explicit `width`/`height`, `object-fit: cover`, and an `onError` fallback to
`/images/placeholder.jpg` — never a broken-image icon.

#!/usr/bin/env node
// One-off image pipeline (NOT shipped to the browser).
//
//   npm run images:optimize
//
// Put the original photos in tools/image-sources/ using this layout, then run
// the script. It prints a table and writes the optimised files into public/.
//
//   tools/image-sources/menu/<name>.jpg        → public/images/menu/<name>.webp     (max 800 px, q80)
//   tools/image-sources/categories/<slug>.jpg  → public/images/categories/<slug>.webp (max 700 px, q80)
//   tools/image-sources/brand/<name>.jpg|png   → public/images/brand/<name>.webp     (max 512 px, q80)
//
// `hero` / `carousel` kinds rewrite the EXISTING settings filenames in place
// (public/images/hero-N.jpg, carousel-N.jpg) because the live Firestore
// settings document points at those exact URLs:
//   tools/image-sources/hero/hero-1.jpg        → public/images/hero-1.jpg          (max 1600 px, q80)
//   tools/image-sources/carousel/carousel-1.jpg → public/images/carousel-1.jpg       (max 1000 px, q78)
//
// The source files themselves are git-ignored — only the optimised output is
// committed, exactly like the original ZIP instruction ("do not commit the
// original ZIP").
//
// A source smaller than 300 px on either side, or one sharp cannot decode, is
// skipped and reported instead of being shipped.

import { existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { basename, extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SRC = join(ROOT, 'tools', 'image-sources');
const OUT = join(ROOT, 'public', 'images');
const MIN_SIDE = 300;

const IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.tif', '.tiff']);

/** Lowercase kebab-case, ASCII letters/digits/hyphens only. */
function kebab(name) {
  return name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// `maxBytes` is a soft ceiling: when an encode is still too heavy the script
// retries at a lower quality (never by changing the aspect ratio).
const RECIPES = {
  menu: { dir: join(OUT, 'menu'), format: 'webp', max: 800, quality: 80, maxBytes: 120 * 1024 },
  categories: { dir: join(OUT, 'categories'), format: 'webp', max: 700, quality: 80, maxBytes: 120 * 1024 },
  brand: { dir: join(OUT, 'brand'), format: 'webp', max: 512, quality: 80 },
  // Banners are cropped to a fixed ratio (16:9) and written over the existing
  // settings filenames, because the live settings doc links to those URLs.
  hero: { dir: OUT, format: 'jpeg', width: 1600, height: 900, quality: 80, keepName: true, maxBytes: 320 * 1024 },
  carousel: { dir: OUT, format: 'jpeg', width: 1000, height: 620, quality: 78, keepName: true, maxBytes: 200 * 1024 },
};

function listSources(kind) {
  const dir = join(SRC, kind);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => IMAGE_EXT.has(extname(f).toLowerCase()))
    .sort()
    .map((f) => join(dir, f));
}

function kb(bytes) {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

async function run() {
  const rows = [];
  const skipped = [];

  for (const [kind, recipe] of Object.entries(RECIPES)) {
    const files = listSources(kind);
    if (files.length === 0) continue;
    mkdirSync(recipe.dir, { recursive: true });

    for (const file of files) {
      const original = basename(file, extname(file));
      // The logo is re-encoded as PNG below (crisp edges, favicon source).
      if (kind === 'brand' && /^logo$/i.test(original)) continue;
      const outName = `${recipe.keepName ? original : kebab(original)}.${recipe.format === 'jpeg' ? 'jpg' : recipe.format}`;
      const outPath = join(recipe.dir, outName);

      let meta;
      try {
        meta = await sharp(file).metadata();
      } catch (err) {
        skipped.push(`${relative(ROOT, file)} — unreadable (${err.message})`);
        continue;
      }

      const width = meta.width || 0;
      const height = meta.height || 0;
      if (width < MIN_SIDE || height < MIN_SIDE) {
        skipped.push(`${relative(ROOT, file)} — too small (${width}×${height})`);
        continue;
      }

      const encode = async (quality) => {
        const pipeline = sharp(file)
          .rotate()
          .resize(
            recipe.width && recipe.height
              ? { width: recipe.width, height: recipe.height, fit: 'cover', position: 'centre' }
              : { width: recipe.max, height: recipe.max, fit: 'inside', withoutEnlargement: true }
          );
        if (recipe.format === 'webp') {
          await pipeline.webp({ quality, effort: 6, smartSubsample: true }).toFile(outPath);
        } else {
          await pipeline.jpeg({ quality, mozjpeg: true, progressive: true }).toFile(outPath);
        }
      };

      // Encode at the preferred quality; step down if the file is still heavy.
      let quality = recipe.quality;
      await encode(quality);
      while (recipe.maxBytes && statSync(outPath).size > recipe.maxBytes && quality > 60) {
        quality -= 5;
        await encode(quality);
      }

      const outMeta = await sharp(outPath).metadata();
      rows.push({
        kind,
        output: relative(ROOT, outPath),
        from: `${width}×${height}`,
        to: `${outMeta.width}×${outMeta.height}`,
        size: kb(statSync(outPath).size),
        quality,
      });
    }
  }

  // Brand extras: favicon + apple-touch-icon derived from the logo.
  const logoPng = join(OUT, 'brand', 'logo.png');
  const logoSrc = existsSync(join(SRC, 'brand'))
    ? listSources('brand').find((f) => /logo/i.test(basename(f)))
    : null;
  const logoBase = logoSrc || (existsSync(logoPng) ? logoPng : null);
  if (logoBase) {
    // Keep a crisp PNG logo (max 512 px) plus the two icon sizes.
    mkdirSync(join(OUT, 'brand'), { recursive: true });
    // When the source IS the already-optimised logo (no originals present),
    // skip the re-encode and only rebuild the icons from it.
    if (logoBase !== logoPng) {
      const logo = sharp(logoBase).rotate().resize({ width: 512, height: 512, fit: 'inside', withoutEnlargement: true });
      await logo.png({ compressionLevel: 9 }).toFile(logoPng);
    }
    await sharp(logoPng).resize({ width: 180, height: 180, fit: 'cover' }).png().toFile(join(OUT, 'brand', 'apple-touch-icon.png'));
    await sharp(logoPng).resize({ width: 128, height: 128, fit: 'cover' }).png().toFile(join(OUT, 'brand', 'favicon.png'));
    rows.push({ kind: 'brand', output: 'public/images/brand/logo.png', from: 'source', to: '≤512', size: kb(statSync(logoPng).size) });
    rows.push({ kind: 'brand', output: 'public/images/brand/favicon.png', from: 'logo', to: '128×128', size: kb(statSync(join(OUT, 'brand', 'favicon.png')).size) });
    rows.push({ kind: 'brand', output: 'public/images/brand/apple-touch-icon.png', from: 'logo', to: '180×180', size: kb(statSync(join(OUT, 'brand', 'apple-touch-icon.png')).size) });
  }

  console.log('\nOptimised files');
  console.log('─'.repeat(96));
  for (const r of rows) {
    const q = r.quality ? `q${r.quality}` : '  —';
    console.log(`${r.kind.padEnd(10)} ${r.output.padEnd(50)} ${r.from.padStart(10)} → ${r.to.padStart(10)}  ${r.size.padStart(10)}  ${q}`);
  }
  if (rows.length === 0) console.log('(nothing to do — is tools/image-sources/ empty?)');

  if (skipped.length > 0) {
    console.log('\nSkipped sources');
    console.log('─'.repeat(96));
    for (const s of skipped) console.log(`- ${s}`);
  }

  const total = rows.reduce((n, r) => n + parseFloat(r.size), 0);
  console.log(`\n${rows.length} file(s) written, ${total.toFixed(1)} KB total.\n`);
}

/** Report dimensions of every optimised file (used by the change log). */
export async function reportImages() {
  const out = [];
  for (const [kind, recipe] of Object.entries(RECIPES)) {
    if (!existsSync(recipe.dir)) continue;
    for (const f of readdirSync(recipe.dir)) {
      const p = join(recipe.dir, f);
      if (!IMAGE_EXT.has(extname(f).toLowerCase()) && !['.webp'].includes(extname(f).toLowerCase())) continue;
      const m = await sharp(p).metadata();
      out.push({ kind, file: relative(ROOT, p), w: m.width, h: m.height, bytes: statSync(p).size });
    }
  }
  return out;
}

if (process.argv[1] && process.argv[1].endsWith('optimize-images.mjs')) {
  run().catch((err) => {
    console.error('Image optimisation failed:', err);
    process.exit(1);
  });
}

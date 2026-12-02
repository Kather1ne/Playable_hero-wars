// art/ (raw sources, any size) → assets/ (trimmed, resized webp the game loads)
// plus assets/art.json: per image size, origin (feet / pivot) and named points
// in output pixels, so the game never hard-codes source canvas coordinates.
//
// Images in the same group share a source canvas (e.g. demon idle/body/head):
// they are scaled together, so points measured on one apply to the others.
// Files in art/ not listed here are copied through unchanged.
import sharp from 'sharp';
import { readdirSync, statSync, mkdirSync, copyFileSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import { join, parse } from 'node:path';

const ART = 'art';
const OUT = 'assets';

// targetHeight = output height of the group's base image bounding box (px).
const GROUPS = {
  demon: {
    base: 'demon_idle',
    targetHeight: 420,
    files: {
      demon_idle: { feet: 'base' },
      demon_hit: { feet: 'own' },
      demon_body: { feet: 'base' },
      demon_head: { feet: 'base', origin: 'center' },
    },
  },
  hero: {
    base: 'hero_windup',
    targetHeight: 440,
    files: {
      hero_windup: { feet: 'base' },
      hero_strike: { feet: 'base', points: { sword: 'swordTip' } },
    },
  },
  house: {
    base: 'house',
    targetHeight: 1040, // 2x of its on-screen size so it stays sharp on 3x phone screens
    files: {
      house: {
        origin: 'bottom',
        // Source canvas points (house.png is 1122×1402).
        points: { roofLeft: [338, 690], roofPeak: [618, 468], roofRight: [918, 683] },
      },
    },
  },
};

// Plain resize / crop, no trimming.
const PLAIN = {
  bg_sky: { width: 941, quality: 80 },
  // Keep the top tufts and flat part of the strip, drop the bottom tufts.
  // Full source resolution: the grass is shown ~1.7x larger than these pixels on phones.
  ground: { crop: { top: 190, bottom: 420 }, scale: 1, quality: 80 },
  // Flat middle of the same strip: tiled (mirrored every other row) below it.
  ground_fill: { src: 'ground', crop: { top: 290, bottom: 410 }, scale: 1, quality: 80 },
  // Atlas sheet: same size (frame coords in mage.json stay valid), just recompressed.
  mage: { scale: 1, quality: 78, alpha: true },
};

mkdirSync(OUT, { recursive: true });
const artFiles = readdirSync(ART).filter((f) => !f.startsWith('.'));
// Images by name (no extension) for the processed groups.
const sources = Object.fromEntries(
  artFiles.filter((f) => /\.(png|webp|jpe?g)$/i.test(f)).map((f) => [parse(f).name, join(ART, f)]),
);
const manifestPath = join(OUT, 'art.json');
const manifest = {};

async function raw(file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height };
}

function bbox({ data, w, h }, thr = 40) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > thr) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/** Feet = middle of the opaque pixels in the bottom 60 rows. */
function feet(img, box) {
  const { data, w } = img;
  const bottom = box.y + box.h - 1;
  let min = Infinity, max = -Infinity;
  for (let y = bottom - 60; y <= bottom; y++) {
    for (let x = box.x; x < box.x + box.w; x++) {
      if (data[(y * w + x) * 4 + 3] > 128) {
        min = Math.min(min, x);
        max = Math.max(max, x);
      }
    }
  }
  return [(min + max) / 2, bottom];
}

/** Rightmost opaque pixel run (sword tip), pulled 20% back toward the body. */
function swordTip(img, box) {
  const { data, w } = img;
  const x = box.x + box.w - 1;
  const ys = [];
  for (let y = box.y; y < box.y + box.h; y++) if (data[(y * w + x) * 4 + 3] > 40) ys.push(y);
  const tipY = ys.reduce((a, b) => a + b, 0) / ys.length;
  return [x - box.w * 0.2, tipY];
}

const newer = (out, src) => existsSync(out) && statSync(out).mtimeMs >= statSync(src).mtimeMs;

async function processGroup(name, g) {
  const baseImg = await raw(sources[g.base]);
  const baseBox = bbox(baseImg);
  const scale = g.targetHeight / baseBox.h;
  const baseFeet = feet(baseImg, baseBox);

  for (const [key, opt] of Object.entries(g.files)) {
    const src = sources[key];
    if (!src) { console.warn(`  ! ${key}: missing in art/`); continue; }
    const img = key === g.base ? baseImg : await raw(src);
    const box = bbox(img);
    const outW = Math.max(1, Math.round(box.w * scale));
    const outH = Math.max(1, Math.round(box.h * scale));
    const toOut = ([x, y]) => ({ x: +((x - box.x) * scale).toFixed(1), y: +((y - box.y) * scale).toFixed(1) });

    const f = opt.feet === 'own' ? feet(img, box) : opt.feet === 'base' ? baseFeet : null;
    let origin;
    if (opt.origin === 'center') origin = { x: 0.5, y: 0.5 };
    else if (opt.origin === 'bottom') origin = { x: 0.5, y: 1 };
    else { const o = toOut(f); origin = { x: +(o.x / outW).toFixed(4), y: +(o.y / outH).toFixed(4) }; }

    const points = {};
    if (f) points.feet = toOut(f);
    for (const [pName, def] of Object.entries(opt.points ?? {})) {
      points[pName] = toOut(def === 'swordTip' ? swordTip(img, box) : def);
    }
    if (name === 'demon' && key === 'demon_idle' && sources.demon_head) {
      const head = await raw(sources.demon_head);
      const hb = bbox(head);
      points.head = toOut([hb.x + hb.w / 2, hb.y + hb.h / 2]);
    }

    const out = join(OUT, `${key}.webp`);
    if (!newer(out, src) || !newer(out, sources[g.base])) {
      await sharp(src).extract({ left: box.x, top: box.y, width: box.w, height: box.h })
        .resize(outW, outH).webp({ quality: 86, alphaQuality: 90, effort: 6 }).toFile(out);
    }
    manifest[key] = { w: outW, h: outH, origin, points, group: name, scale: +scale.toFixed(5) };
    console.log(`  ${key}.webp`.padEnd(24), `${outW}×${outH}`, `${(statSync(out).size / 1024).toFixed(0)} KB`);
  }
}

async function processPlain(key, opt) {
  const src = sources[opt.src ?? key];
  if (!src) return;
  const meta = await sharp(src).metadata();
  let pipeline = sharp(src);
  let w = meta.width, h = meta.height;
  if (opt.crop) {
    h = opt.crop.bottom - opt.crop.top;
    pipeline = pipeline.extract({ left: 0, top: opt.crop.top, width: w, height: h });
  }
  const scale = opt.width ? opt.width / w : opt.scale ?? 1;
  const outW = Math.round(w * scale);
  const outH = Math.round(h * scale);
  const out = join(OUT, `${key}.webp`);
  if (!newer(out, src)) {
    if (outW !== w || outH !== h) pipeline = pipeline.resize(outW, outH);
    await pipeline.webp({ quality: opt.quality ?? 82, alphaQuality: 85, effort: 6 }).toFile(out);
  }
  manifest[key] = { w: outW, h: outH, scale: +scale.toFixed(5) };
  console.log(`  ${key}.webp`.padEnd(24), `${outW}×${outH}`, `${(statSync(out).size / 1024).toFixed(0)} KB`);
}

const handled = new Set([...Object.values(GROUPS).flatMap((g) => Object.keys(g.files)), ...Object.keys(PLAIN)]);

console.log('Preparing art → assets/');
for (const [name, g] of Object.entries(GROUPS)) await processGroup(name, g);
for (const [key, opt] of Object.entries(PLAIN)) await processPlain(key, opt);
for (const file of artFiles) {
  if (handled.has(parse(file).name) && /\.(png|webp|jpe?g)$/i.test(file)) continue;
  const src = join(ART, file);
  const out = join(OUT, file);
  if (!newer(out, src)) copyFileSync(src, out);
}

const json = JSON.stringify(manifest, null, 1);
if (!existsSync(manifestPath) || readFileSync(manifestPath, 'utf8') !== json) writeFileSync(manifestPath, json);

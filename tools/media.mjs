// Background art pipeline: media-raw/<id>.png|jpg|webp -> src/assets/media/<id>.avif + .webp (1600w)
// and <id>-2800.avif + .webp (2800w, for srcset). Ids: hero-bg, problem, guard, bg-next, bg-numbers, bg-waitlist.
// Usage: node tools/media.mjs [id ...]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAW = path.join(ROOT, 'media-raw'), OUT = path.join(ROOT, 'src/assets/media');
const IDS = ['hero-bg', 'problem', 'guard', 'bg-next', 'bg-numbers', 'bg-waitlist'];
const want = process.argv.slice(2).length ? process.argv.slice(2) : IDS;
const kb = (f) => (fs.statSync(f).size / 1024).toFixed(0).padStart(5) + ' KB';

fs.mkdirSync(OUT, { recursive: true });
let found = 0, over = 0;
for (const id of want) {
  if (!IDS.includes(id)) { console.error(`unknown id "${id}" (expected ${IDS.join(', ')})`); process.exit(1); }
  const src = ['png', 'jpg', 'jpeg', 'webp'].map((e) => path.join(RAW, `${id}.${e}`)).find(fs.existsSync);
  if (!src) { console.log(`${id}: no file in media-raw/ (skipped)`); continue; }
  found++;
  const meta = await sharp(src).metadata();
  for (const [suffix, w] of [['', 1600], ['-2800', 2800]]) {
    const width = Math.min(w, meta.width); // never upscale
    if (suffix && width <= 1600) { for (const e of ['avif', 'webp']) fs.rmSync(path.join(OUT, `${id}${suffix}.${e}`), { force: true }); continue; } // no wide variant for a small source
    const img = () => sharp(src).resize({ width, withoutEnlargement: true });
    const avif = path.join(OUT, `${id}${suffix}.avif`), webp = path.join(OUT, `${id}${suffix}.webp`);
    await img().avif({ quality: 45, effort: 6 }).toFile(avif);
    await img().webp({ quality: 72, effort: 5 }).toFile(webp);
    const big = !suffix && fs.statSync(avif).size > 250 * 1024; if (big) over++;
    console.log(`${id}${suffix}  ${width}w  avif ${kb(avif)}  webp ${kb(webp)}${big ? '   (over the 250 KB AVIF target: use a softer or simpler image)' : ''}`);
  }
}
console.log(found ? `${found} image(s) converted into src/assets/media/${over ? `; ${over} over target` : ''}` : 'nothing to convert: put <id>.png|jpg|webp in media-raw/');

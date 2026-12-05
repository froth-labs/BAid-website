// Background art pipeline: media-raw/<id>.png|jpg|webp -> src/assets/media/<id>.avif + .webp (1600w)
// and <id>-2800.avif + .webp (2800w, for srcset). Ids: problem, guard, bg-next, bg-waitlist.
// Hero video: media-raw/hero-video.mp4 (rendered by tools/hero-scene.mjs, 4:5) -> src/assets/media/hero-video.mp4 (H.264)
// + .webm (VP9), 1000 wide, aspect kept, no audio, each <= 3 MB, plus hero-video-poster.avif (the frame at POSTER_AT). Needs ffmpeg and ffprobe on PATH.
// Usage: node tools/media.mjs [id ...]   (id "hero-video" converts only the video)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAW = path.join(ROOT, 'media-raw'), OUT = path.join(ROOT, 'src/assets/media');
const IDS = ['problem', 'guard', 'bg-next', 'bg-waitlist'], VIDEO = 'hero-video';
const POSTER_AT = 6.9; // seconds: beat 4 of the Guard story (stale write pushed back, the whole story in one still)
const want = process.argv.slice(2).length ? process.argv.slice(2) : [...IDS, VIDEO];
const kb = (f) => (fs.statSync(f).size / 1024).toFixed(0).padStart(5) + ' KB';

fs.mkdirSync(OUT, { recursive: true });
let found = 0, over = 0;
for (const id of want) {
  if (id === VIDEO) { if (await heroVideo()) found++; continue; }
  if (!IDS.includes(id)) { console.error(`unknown id "${id}" (expected ${[...IDS, VIDEO].join(', ')})`); process.exit(1); }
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
console.log(found ? `${found} file(s) converted into src/assets/media/${over ? `; ${over} over target` : ''}` : 'nothing to convert: put <id>.png|jpg|webp or hero-video.mp4 in media-raw/');

// The video is decoration in the hero's glass frame: muted, so the audio track is dropped. Each file is capped at 3 MB:
// the bitrate ceiling is set from the clip's length, and the encode is retried 20% lower if a file still lands over.
async function heroVideo() {
  const src = path.join(RAW, `${VIDEO}.mp4`);
  if (!fs.existsSync(src)) { console.log(`${VIDEO}: no media-raw/${VIDEO}.mp4 (skipped)`); return false; }
  const ff = (...a) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...a], { stdio: 'inherit' });
  const secs = parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', src]).toString());
  const MAX = 3 * 1024 * 1024, W = 1000, scale = `scale=${W}:-2:flags=lanczos`; // -2 keeps the source's aspect (4:5)
  for (const [ext, codec] of [['mp4', ['-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart']], ['webm', ['-c:v', 'libvpx-vp9', '-crf', '31', '-row-mt', '1', '-deadline', 'good', '-cpu-used', '2']]]) {
    const out = path.join(OUT, `${VIDEO}.${ext}`);
    let kbps = Math.floor((MAX * 8 * 0.92) / secs / 1000);
    for (let i = 0; i < 4; i++) {
      ff('-i', src, '-an', '-vf', scale, ...codec, ...(ext === 'mp4' ? ['-maxrate', `${kbps}k`, '-bufsize', `${kbps * 2}k`] : ['-b:v', `${kbps}k`]), out);
      if (fs.statSync(out).size <= MAX) break;
      kbps = Math.floor(kbps * 0.8);
    }
    const size = fs.statSync(out).size;
    console.log(`${VIDEO}.${ext}  ${W}w  ${kb(out)}${size > MAX ? '   (still over 3 MB: shorten the clip)' : ''}`);
  }
  const png = path.join(OUT, `${VIDEO}-poster.png`), poster = path.join(OUT, `${VIDEO}-poster.avif`);
  ff('-ss', String(POSTER_AT), '-i', src, '-frames:v', '1', '-vf', scale, png); // phones and Reduce motion show this still
  await sharp(png).avif({ quality: 62, effort: 6 }).toFile(poster); fs.rmSync(png);
  console.log(`${VIDEO}-poster  avif ${kb(poster)}`);
  return true;
}

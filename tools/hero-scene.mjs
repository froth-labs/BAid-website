// The hero video, rendered in code: the Guard story. One record (a stack of versions, newest in front), agent A on the
// left, agent B below right. A and B read v41; B writes v42; A writes from its old copy (the one orange packet); Guard,
// a pane of glass across A's wire, refuses it with a ripple; A re-reads and writes v43, nothing lost; then it eases back.
// A 12 s seamless loop at 30 fps, 1200x1500 (4:5), captioned bottom-left in Geist Mono. Canvas 2D in headless Chrome
// (no GPU needed), deterministic: same parameters, same frames. Scene and timeline: tools/hero-scene-canvas.js.
// Writes media-raw/hero-scene/NNNN.png, media-raw/hero-scene-sheet.png (12 frames at phone size, 360 px wide) and
// media-raw/hero-video.mp4 (H.264, yuv420p, near-lossless master); then run node tools/media.mjs hero-video.
// Usage: node tools/hero-scene.mjs            all frames + video
//        node tools/hero-scene.mjs --preview  the 12 frames of P.sheet + contact sheet, no video
//        node tools/hero-scene.mjs --at=6.5,11.6  just these seconds (frames in media-raw/hero-scene/)
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { chromePath } from './chrome.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAW = path.join(ROOT, 'media-raw'), DIR = path.join(RAW, 'hero-scene');
const at = process.argv.find((a) => a.startsWith('--at='));      // --at=6.5,6.8: preview these seconds instead of P.sheet
const preview = process.argv.includes('--preview') || !!at;

// Every look parameter of the render (the story's timing is S in the scene file). World units are pixels at z = 0.
const P = {
  seed: 5207, w: 1200, h: 1500, fps: 30, secs: 12,
  ink: '#0A0A0B', bone: '#F2EDE4', muted: '#8A867E', orange: '#FF4F1A',
  dist: 3000, zoom: 1.15, lookY: -100, drift: [40, 26],             // camera distance and zoom, slow elliptical drift over the loop
  slot0: [261, 110, 0], step: [12, 88, -210], enter: [-30, -40, 320], card: [400, 232], dim: [0.5, 0.3], dof: 1.6,
  a: [-405, 110, 60], b: [348, -400, 60], node: 112, ghost: [-371, -85, 60], ghostSize: [214, 76],
  guard: { u: 0.8, gap: 0.075, back: 0.26, yaw: 62, w: 230, h: 430, mesh: 28, speed: 300 },
  frost: [4, 5], tint: [0.16, 0.055, 0.035], edge: 0.16, spec: 0.6, shadow: 0.55,
  key: [0.86, 0.05, 0.85, 0.1], mesh: { z: -1500, gap: 92, cols: 12, rows: 14, line: 0.06, dot: 0.24, blur: 1.4 },
  motes: 28, moteDefocus: 0.012, moteGain: 0.5, wire: 0.22, vignette: 0.5,
  cap: { x: 64, y: 92, size: 38, top: 96 },
  sheet: [0, 0.9, 1.7, 2.7, 3.6, 4.9, 5.9, 6.6, 7.3, 8.6, 9.7, 10.9],  // preview: seconds, one or two per beat
};

const N = P.fps * P.secs;
const times = preview ? (at ? at.slice(5).split(',').map(Number) : P.sheet).map((s) => s / P.secs) : Array.from({ length: N }, (_, i) => i / N);
const font = (f) => fs.readFileSync(path.join(ROOT, 'node_modules/geist/dist/fonts', f)).toString('base64');
const fonts = { GM: font('geist-mono/GeistMono-Regular.woff2'), GMM: font('geist-mono/GeistMono-Medium.woff2'), GS: font('geist-sans/Geist-Medium.woff2') };
fs.rmSync(DIR, { recursive: true, force: true }); fs.mkdirSync(DIR, { recursive: true });

const browser = await puppeteer.launch({ executablePath: chromePath, headless: true, args: ['--disable-gpu', '--force-color-profile=srgb'] });
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error('page error:', e.message));
  page.on('console', (m) => m.type() === 'error' && console.error('console:', m.text()));
  await page.setContent(`<!doctype html><canvas width="${P.w}" height="${P.h}"></canvas>`);
  await page.addScriptTag({ path: path.join(ROOT, 'tools/hero-scene-canvas.js') });
  await page.evaluate((p, f) => window.setup(p, f), P, fonts);
  const png = (url) => Buffer.from(url.split(',')[1], 'base64');
  let first;
  for (const [k, t] of times.entries()) {
    const t0 = Date.now(), url = await page.evaluate((x) => window.frame(x), t);
    if (k === 0) first = url;
    fs.writeFileSync(path.join(DIR, `${String(k).padStart(4, '0')}.png`), png(url));
    process.stdout.write(`\rframe ${k + 1}/${times.length}  ${Date.now() - t0} ms   `);
  }
  // self-check: the loop is seamless, the image at t = 1 is the image at t = 0
  if (!preview) assert.equal(await page.evaluate(() => window.frame(1)), first, 'loop is not seamless: t = 1 differs from t = 0');
  console.log('\nseamless loop check: ' + (preview ? 'skipped in preview' : 'ok'));
} finally { await browser.close(); }

const ff = (...a) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...a], { stdio: 'inherit' });
const every = Math.max(1, Math.floor(times.length / 12));
ff('-framerate', '1', '-i', path.join(DIR, '%04d.png'), '-vf', `select='not(mod(n\\,${every}))',scale=360:-1:flags=lanczos,tile=4x3:padding=8:color=0x303030`, '-frames:v', '1', path.join(RAW, 'hero-scene-sheet.png'));
console.log('contact sheet: media-raw/hero-scene-sheet.png (frames at phone size)');
if (!preview) {
  ff('-framerate', String(P.fps), '-i', path.join(DIR, '%04d.png'), '-c:v', 'libx264', '-preset', 'slow', '-crf', '12', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path.join(RAW, 'hero-video.mp4'));
  console.log(`media-raw/hero-video.mp4  ${(fs.statSync(path.join(RAW, 'hero-video.mp4')).size / 1048576).toFixed(1)} MB  ${N} frames  next: node tools/media.mjs hero-video`);
}

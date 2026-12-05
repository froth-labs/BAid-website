// The hero video, rendered in code: "record versions". Seven frosted glass slabs (successive versions of one record)
// in a fanned row in the void; the fourth, signal orange, glides out of line toward the camera, pauses, slides back
// and the row settles. A 6 s seamless loop at 30 fps, 1200x1500 (4:5), rendered with three.js in headless Chrome
// (SwiftShader, no GPU needed), deterministic: same parameters, same frames. Scene code: tools/hero-scene-gl.js.
// Writes media-raw/hero-scene/NNNN.png, media-raw/hero-scene-sheet.png (contact sheet) and media-raw/hero-video.mp4
// (H.264, yuv420p, near-lossless master); then run node tools/media.mjs hero-video to make the site files.
// Usage: node tools/hero-scene.mjs            all frames + video
//        node tools/hero-scene.mjs --preview  8 frames across the loop + contact sheet, no video
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';
import puppeteer from 'puppeteer-core';
import { chromePath } from './chrome.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAW = path.join(ROOT, 'media-raw'), DIR = path.join(RAW, 'hero-scene');
const preview = process.argv.includes('--preview');

// Every parameter of the render. Change one on purpose to change the film; the seed places the dust motes.
const P = {
  seed: 5207, w: 1200, h: 1500, ss: 2, msaa: 0, fps: 30, secs: 6,
  ground: '#0A0A0B', bone: '#F2EDE4', orange: '#FF4F1A',
  n: 7, odd: 3, gap: 0.3, fan: 3, thick: 0.045, height: 2.0, width: 1.15, bevel: 0.016,
  rest: 0, slide: 0.75, settle: 0.012, bob: 0.01,
  backAt: [0.16, 0.44], outAt: [0.7, 0.96],                     // loop fractions: slide back in, glide out again
  fov: 24, dist: 9.2, az: 40, orbit: 10, el: -6, look: [0.05, 0, 0.1],
  keyPos: [-1.2, 5, 3], keyAt: [0.2, 0.9, 0.5], keyGain: 5, keyCone: 15,
  rimPos: [-1.5, 1.2, -4], rimGain: 1.2, fillGain: 0.015,
  envKey: [0.35, 7, 30, [0.67, 1.2, 0.74]], envRim: [5, 5, 1.2, [-0.64, 0.6, -0.77]], envTop: [8, 8, 0.12, [0, 1, 0]], envGain: 1,
  boneGlass: { roughness: 0.24, transmission: 0.38, thickness: 0.25, attenuationDistance: 0.35, emissiveIntensity: 0.01 }, boneGlow: [0.2, 1],
  orangeGlass: { roughness: 0.2, transmission: 0.5, thickness: 0.25, attenuationDistance: 0.4, emissiveIntensity: 0.06 }, orangeGlow: [0.35, 1.2],
  fog: [-0.9, 2.4], dof: 0.9, motes: [26, 7], moteGain: 6, exposure: 1, vignette: 0.35,
};

const N = P.fps * P.secs;
const frames = preview ? Array.from({ length: 8 }, (_, i) => Math.round((i * N) / 8)) : Array.from({ length: N }, (_, i) => i);
const { outputFiles } = await esbuild.build({ entryPoints: [path.join(ROOT, 'tools/hero-scene-gl.js')], bundle: true, format: 'iife', write: false, logLevel: 'error' });
fs.rmSync(DIR, { recursive: true, force: true }); fs.mkdirSync(DIR, { recursive: true });

const browser = await puppeteer.launch({ executablePath: chromePath, headless: true, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-webgl'] });
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error('page error:', e.message));
  page.on('console', (m) => m.type() === 'error' && console.error('console:', m.text()));
  await page.setContent(`<!doctype html><canvas width="${P.w}" height="${P.h}"></canvas>`);
  await page.addScriptTag({ content: outputFiles[0].text });
  await page.evaluate((p) => window.setup(p), P);
  const png = (url) => Buffer.from(url.split(',')[1], 'base64');
  let first;
  for (const [k, i] of frames.entries()) {
    const t0 = Date.now(), url = await page.evaluate((t) => window.frame(t), i / N);
    if (i === 0) first = url;
    fs.writeFileSync(path.join(DIR, `${String(k).padStart(4, '0')}.png`), png(url));
    process.stdout.write(`\rframe ${k + 1}/${frames.length}  ${Date.now() - t0} ms   `);
  }
  // self-check: the loop is seamless, the image at t = 1 is the image at t = 0
  if (!preview) assert.equal(await page.evaluate(() => window.frame(1)), first, 'loop is not seamless: t = 1 differs from t = 0');
  console.log('\nseamless loop check: ' + (preview ? 'skipped in preview' : 'ok'));
} finally { await browser.close(); }

const ff = (...a) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...a], { stdio: 'inherit' });
const every = Math.max(1, Math.floor(frames.length / 8));
ff('-framerate', '1', '-i', path.join(DIR, '%04d.png'), '-vf', `select='not(mod(n\\,${every}))',scale=400:-1:flags=lanczos,tile=4x2:padding=8:color=0x303030`, '-frames:v', '1', path.join(RAW, 'hero-scene-sheet.png'));
console.log('contact sheet: media-raw/hero-scene-sheet.png');
if (!preview) {
  ff('-framerate', String(P.fps), '-i', path.join(DIR, '%04d.png'), '-c:v', 'libx264', '-preset', 'slow', '-crf', '12', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path.join(RAW, 'hero-video.mp4'));
  console.log(`media-raw/hero-video.mp4  ${(fs.statSync(path.join(RAW, 'hero-video.mp4')).size / 1048576).toFixed(1)} MB  ${N} frames  next: node tools/media.mjs hero-video`);
}

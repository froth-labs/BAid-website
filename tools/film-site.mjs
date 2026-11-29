// Records the site animating, as a 1080p promo video: intro, hero reveal, Figure 1, then a smooth
// scroll through the problem scene, the check, smart reads, the numbers and the waitlist.
//   node tools/film-site.mjs [http://localhost:8120] [design/media/baid-site-tour]
// Writes <out>.webm (raw) and <out>.mp4 (H.264, for X / LinkedIn). Needs Chrome and ffmpeg.
import { execFileSync } from 'node:child_process';
import puppeteer from 'puppeteer-core';
import { chromePath } from './chrome.mjs';

const [base = 'http://localhost:8120', out = 'design/media/baid-site-tour'] = process.argv.slice(2);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// Not flagged as automation, so the site plays exactly as a visitor sees it (intro, smooth scroll).
const browser = await puppeteer.launch({ executablePath: chromePath, headless: 'new', args: ['--hide-scrollbars', '--disable-blink-features=AutomationControlled', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
await page.evaluateOnNewDocument(() => { try { localStorage.setItem('baid-theme', 'dark'); sessionStorage.clear(); } catch {} });
await page.mouse.move(1400, 520);

const rec = await page.screencast({ path: `${out}.webm` });
try {
await page.goto(`${base}/?intro`, { waitUntil: 'networkidle0' });
await wait(9000); // intro curtain, headline blur-in, Figure 1 cycles through off / report / protect
// glide down: small wheel steps feel like a person scrolling (and drive the smooth scroll)
const glide = async (px, ms) => { const steps = Math.round(ms / 40); for (let i = 0; i < steps; i++) { await page.mouse.wheel({ deltaY: px / steps }); await wait(40); } };
const at = async (sel, hold) => { const found = await page.evaluate((s) => { const el = document.querySelector(s); if (el) window.__target = el.getBoundingClientRect().top + scrollY - 70; return !!el; }, sel); if (!found) throw new Error(`film-site: no ${sel} on the page`); const dy = await page.evaluate(() => (window.__target ?? scrollY) - scrollY); await glide(dy, Math.min(4000, Math.max(1200, Math.abs(dy) * 1.2))); await wait(hold); };
await at('#problem', 800);
await glide(3600, 9000);            // scroll scene: A reads, B changes it, A writes back, nobody notices
await wait(1200);
await at('#approach', 3500);        // the check: B passes, A flagged
await at('#next', 4000);            // smart reads: one search, not two
await at('#numbers', 3500);         // our demo, counted
await at('#waitlist', 3000);
await rec.stop();
} finally { await browser.close(); }

execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', `${out}.webm`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-preset', 'slow', '-r', '30', '-movflags', '+faststart', `${out}.mp4`]);
console.log(`wrote ${out}.webm and ${out}.mp4`);

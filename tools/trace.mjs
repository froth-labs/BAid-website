// Scroll smoothness: wheel-scrolls the home page top to bottom at 1440x900 in a Chrome that does not
// announce automation (so Lenis and the pointer effects run as for a visitor), records a Performance
// trace, and prints frame times (rAF deltas), long tasks and where main-thread time went.
//   node tools/trace.mjs [baseUrl] [--out=/tmp/trace.json] [--headful=1] [--cpu=4]   (--cpu slows the CPU N times, like a mid-range laptop)
import fs from 'node:fs';
import puppeteer from 'puppeteer-core';
import { chromePath } from './chrome.mjs';

const args = process.argv.slice(2), flags = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')));
const base = args.find((a) => !a.startsWith('--')) || 'http://localhost:8120', out = flags.out || '/tmp/baid-trace.json';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: chromePath, headless: flags.headful ? false : 'new', ignoreDefaultArgs: ['--enable-automation'],
  args: ['--disable-blink-features=AutomationControlled', '--window-size=1440,1000', '--hide-scrollbars'] });
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900 });
if (flags.cpu) await page.emulateCPUThrottling(+flags.cpu);
await page.evaluateOnNewDocument(() => {
  try { sessionStorage.setItem('baid-intro', '1'); localStorage.setItem('baid-view', 'human'); localStorage.removeItem('baid-motion'); } catch {}
  window.__frames = []; let last = 0;
  const f = (t) => { if (window.__rec) window.__frames.push(t - last); last = t; requestAnimationFrame(f); };
  requestAnimationFrame(f);
});
await page.goto(base + '/', { waitUntil: 'networkidle0' });
console.log('navigator.webdriver =', await page.evaluate(() => navigator.webdriver));
await page.mouse.move(700, 400);
await wait(5000); // past the 4 s deferred setup in award.js
await page.tracing.start({ path: out, categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'disabled-by-default-devtools.timeline.frame', 'toplevel', 'blink', 'cc', 'gpu', 'v8.execute'] });
await page.evaluate(() => { window.__rec = true; });
const max = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
for (let i = 0; i < 400 && (await page.evaluate(() => scrollY)) < max - 4; i++) {
  await page.mouse.move(500 + (i % 9) * 40, 300 + (i % 5) * 50); // a pointer that moves while scrolling, as a person's does
  await page.mouse.wheel({ deltaY: 120 }); await wait(60);
}
await wait(1200);
await page.evaluate(() => { window.__rec = false; });
await page.tracing.stop();
const frames = (await page.evaluate(() => window.__frames)).filter((d) => d > 0 && d < 1000).sort((a, b) => a - b);
await browser.close();

const ev = JSON.parse(fs.readFileSync(out, 'utf8')).traceEvents;
// the renderer main thread with the most work is the page's
const mains = ev.filter((e) => e.name === 'thread_name' && e.args.name === 'CrRendererMain').map((e) => `${e.pid}:${e.tid}`);
const count = {}; ev.forEach((e) => { const k = `${e.pid}:${e.tid}`; if (mains.includes(k) && e.dur) count[k] = (count[k] || 0) + e.dur; });
const main = Object.entries(count).sort((a, b) => b[1] - a[1])[0][0];
const onMain = ev.filter((e) => `${e.pid}:${e.tid}` === main && e.ph === 'X' && e.dur);
const tasks = onMain.filter((e) => e.name === 'RunTask' || e.name === 'ThreadControllerImpl::RunTask');
const long = tasks.filter((e) => e.dur > 50e3).map((e) => +(e.dur / 1e3).toFixed(1)).sort((a, b) => b - a);
const groups = { scripting: /^(FunctionCall|EvaluateScript|TimerFire|FireAnimationFrame|EventDispatch|v8\.callFunction|RunMicrotasks|FireIdleCallback)$/, style: /^(UpdateLayoutTree|RecalculateStyles|ScheduleStyleRecalculation)$/, layout: /^(Layout|UpdateLayout|HitTest)$/, paint: /^(Paint|PaintImage|PrePaint|Layerize|UpdateLayer|Decode.*)$/, composite: /^(Commit|CompositeLayers|UpdateLayerTree|ActivateLayerTree)$/ };
const sums = Object.fromEntries(Object.keys(groups).map((k) => [k, 0]));
for (const e of onMain) for (const [k, re] of Object.entries(groups)) if (re.test(e.name)) sums[k] += e.dur / 1e3;
// raster and GPU work happens off the main thread; sum it too, it is what makes backdrop-filter expensive
const off = { raster: 0, gpu: 0 };
ev.forEach((e) => { if (e.ph !== 'X' || !e.dur) return; if (/^(RasterTask|TileManager::|RasterizerTask)/.test(e.name)) off.raster += e.dur / 1e3; if (/^(GPUTask|CommandBuffer|SkiaGpu|Gpu.*Draw)/.test(e.name)) off.gpu += e.dur / 1e3; });
// main-thread work per frame (style, layout, paint and rAF scripts), the number that turns into lag on a slower machine
const bmf = onMain.filter((e) => e.name === 'ProxyMain::BeginMainFrame').map((e) => e.dur / 1e3).sort((a, b) => a - b);
const p = (q) => frames[Math.min(frames.length - 1, Math.floor(frames.length * q))];
const avg = frames.reduce((a, b) => a + b, 0) / frames.length;
const r = (x) => +x.toFixed(1);
console.log(JSON.stringify({
  frames: frames.length, mainFrameAvgMs: r(bmf.reduce((a, b) => a + b, 0) / bmf.length), mainFrameP95Ms: r(bmf[Math.floor(bmf.length * 0.95)] || 0), avgMs: r(avg), p50Ms: r(p(0.5)), p95Ms: r(p(0.95)), p99Ms: r(p(0.99)), over20ms: frames.filter((d) => d > 20).length, over33ms: frames.filter((d) => d > 33.4).length,
  longTasksMs: long, mainThreadMs: Object.fromEntries(Object.entries(sums).map(([k, v]) => [k, r(v)])), offMainMs: Object.fromEntries(Object.entries(off).map(([k, v]) => [k, r(v)])),
}, null, 1));

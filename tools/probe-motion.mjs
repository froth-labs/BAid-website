// How much is moving at once? Counts running CSS animations at rest on each screen of the home page.
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--hide-scrollbars', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 900 });
await p.goto((process.argv[2] || 'http://localhost:8120') + '/', { waitUntil: 'networkidle0' });
await new Promise((r) => setTimeout(r, 3500));
const h = await p.evaluate(() => document.body.scrollHeight);
for (let y = 0; y < h - 900; y += 900) {
  await p.evaluate((v) => window.scrollTo({ top: v, behavior: 'instant' }), y); await new Promise((r) => setTimeout(r, 2600));
  const r = await p.evaluate(() => {
    const onScreen = (el) => { if (!el) return false; const q = el.getBoundingClientRect(); return q.bottom > 60 && q.top < innerHeight && q.width > 0; };
    const live = document.getAnimations().filter((a) => a.playState === 'running' && a.effect && onScreen(a.effect.target));
    const names = {}; live.forEach((a) => { const n = a.animationName || ('transition:' + a.transitionProperty); names[n] = (names[n] || 0) + 1; });
    return names;
  });
  console.log(`screen at ${String(y).padStart(5)}px:`, Object.keys(r).length ? JSON.stringify(r) : 'nothing running');
}
await b.close();

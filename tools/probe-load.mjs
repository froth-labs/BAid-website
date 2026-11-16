// Timeline of the hero arriving: is anything visible before the motion layer starts?
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--enable-unsafe-swiftshader'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 900 });
await p.evaluateOnNewDocument(() => {
  window.__log = []; const t0 = performance.now();
  const tick = () => {
    const q = (s) => document.querySelector(s), o = (el) => (el ? (+getComputedStyle(el).opacity).toFixed(2) : '-');
    const wi = q('.hero h1 .wi'), last = [...document.querySelectorAll('.hero h1 .wi')].pop();
    if (document.body) window.__log.push([Math.round(performance.now() - t0), document.documentElement.classList.contains('fx') ? 'fx' : '--', 'copy ' + o(q('.hero-copy')), 'status ' + o(q('.status')), 'h1 ' + o(q('.hero h1')), 'word1 ' + (wi ? getComputedStyle(wi).transform.split(',').pop().replace(')', '').trim() : '-'), 'wordN ' + (last ? getComputedStyle(last).transform.split(',').pop().replace(')', '').trim() : '-'), 'lede ' + o(q('.lede')), 'fig ' + o(q('.fig-wrap'))].join(' | '));
    window.__anims = Math.max(window.__anims || 0, document.getAnimations().filter((a) => a.transitionProperty === 'opacity').length);
    if (performance.now() - t0 < 2600) setTimeout(tick, 120);
  };
  tick();
});
await p.goto((process.argv[2] || 'http://localhost:8120') + '/', { waitUntil: 'networkidle0' });
await new Promise((r) => setTimeout(r, 2700));
console.log((await p.evaluate(() => window.__log)).join('\n')); console.log('max opacity transitions running at once:', await p.evaluate(() => window.__anims));
await b.close();

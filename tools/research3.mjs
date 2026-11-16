// How do reference sites move? Counts running animations, canvases, videos; samples a few scroll depths.
import puppeteer from 'puppeteer-core';
const sites = process.argv.slice(2);
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--hide-scrollbars', '--enable-unsafe-swiftshader'] });
await Promise.all(sites.map(async (s) => {
  const p = await b.newPage(); await p.setViewport({ width: 1440, height: 900 });
  try { await p.goto('https://' + s, { waitUntil: 'networkidle2', timeout: 45000 }); } catch (e) { console.log(s, 'nav', e.message.slice(0, 60)); }
  await new Promise((r) => setTimeout(r, 2500));
  const name = s.replace(/[\/.]/g, '_');
  const probe = () => p.evaluate(() => ({ anims: document.getAnimations().length, canvas: document.querySelectorAll('canvas').length, video: document.querySelectorAll('video').length, svgs: document.querySelectorAll('svg').length, marquee: [...document.querySelectorAll('*')].filter((e) => /marquee|ticker|scroll/i.test(getComputedStyle(e).animationName)).length, sticky: [...document.querySelectorAll('*')].filter((e) => getComputedStyle(e).position === 'sticky').length, h: document.body.scrollHeight }));
  const out = [await probe()];
  for (const y of [1800, 3600]) { await p.evaluate((v) => window.scrollTo(0, v), y); await p.mouse.move(700, 450); await new Promise((r) => setTimeout(r, 1600)); await p.screenshot({ path: `design/research/dyn-${name}-${y}.jpg`, type: 'jpeg', quality: 60 }); out.push(await probe()); }
  console.log(s, JSON.stringify(out));
  await p.close();
}));
await b.close();

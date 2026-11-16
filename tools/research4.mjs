import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--hide-scrollbars', '--enable-unsafe-swiftshader'] });
await Promise.all(process.argv.slice(2).map(async (s) => {
  const p = await b.newPage(); await p.setViewport({ width: 1440, height: 900 });
  try { await p.goto('https://' + s, { waitUntil: 'networkidle2', timeout: 45000 }); } catch (e) { console.log(s, e.message.slice(0, 50)); }
  const name = s.replace(/[\/.]/g, '_');
  // walk down so lazy sections mount, then capture the last two screens
  const h = await p.evaluate(() => document.body.scrollHeight);
  for (let y = 0; y < h; y += 800) { await p.evaluate((v) => window.scrollTo(0, v), y); await new Promise((r) => setTimeout(r, 180)); }
  const h2 = await p.evaluate(() => document.body.scrollHeight);
  for (const [i, y] of [[1, h2 - 1800], [2, h2 - 900]]) { await p.evaluate((v) => window.scrollTo(0, v), y); await new Promise((r) => setTimeout(r, 1500)); await p.screenshot({ path: `design/research/bottom-${name}-${i}.jpg`, type: 'jpeg', quality: 62 }); }
  const nav = await p.evaluate(() => [...document.querySelectorAll('header a, header button, nav a, nav button')].map((e) => e.innerText.trim()).filter((t) => t && t.length < 24).slice(0, 24).join(' | '));
  const foot = await p.evaluate(() => { const f = document.querySelector('footer'); return f ? f.innerText.replace(/\n+/g, ' / ').slice(0, 700) : ''; });
  console.log(s, '\n  NAV:', nav, '\n  FOOTER:', foot);
  await p.close();
}));
await b.close();

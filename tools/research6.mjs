// Vertical rhythm: how far apart are section headings, and how much is on the first screen?
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--hide-scrollbars', '--enable-unsafe-swiftshader'] });
for (const url of process.argv.slice(2)) {
  const p = await b.newPage(); await p.setViewport({ width: 1440, height: 900 });
  try {
    await p.goto(url, { waitUntil: 'networkidle2', timeout: 45000 }); await new Promise((r) => setTimeout(r, 2000));
    const h = await p.evaluate(() => document.body.scrollHeight);
    for (let y = 0; y < h; y += 900) { await p.evaluate((v) => window.scrollTo(0, v), y); await new Promise((r) => setTimeout(r, 120)); }
    console.log(url.replace(/^https?:\/\//, ''), JSON.stringify(await p.evaluate(() => {
      const tops = [...document.querySelectorAll('h2')].filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect().top + scrollY).sort((a, b) => a - b);
      const gaps = tops.slice(1).map((t, i) => t - tops[i]).filter((g) => g > 120), med = gaps.sort((a, b) => a - b)[Math.floor(gaps.length / 2)];
      const vis = (e) => { const r = e.getBoundingClientRect(), y = r.top + scrollY; return r.width > 0 && r.height > 0 && y < 900 && y + r.height > 60; };
      const h1 = document.querySelector('h1'), cs = h1 ? getComputedStyle(h1) : null;
      return { h2count: tops.length, medianGapBetweenH2: Math.round(med || 0), pageHeight: document.body.scrollHeight, firstScreenWords: [...document.querySelectorAll('h1, h2, h3, p, a, button, span, li')].filter((e) => !e.children.length && vis(e)).map((e) => e.innerText || '').join(' ').split(/\s+/).filter(Boolean).length, h1size: cs && cs.fontSize, h1align: cs && cs.textAlign };
    })));
  } catch (e) { console.log(url, 'failed', e.message.slice(0, 60)); }
  await p.close();
}
await b.close();

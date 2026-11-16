// Film strip of the page arriving, then the pointer moving across the hero, then the dock after a scroll.
import puppeteer from 'puppeteer-core';
const base = process.argv[2] || 'http://localhost:8120';
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--hide-scrollbars', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 900 });
const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
await p.goto(base + '/', { waitUntil: 'domcontentloaded' });
for (const [i, ms] of [[1, 260], [2, 380], [3, 520], [4, 900]]) { await wait(ms); await p.screenshot({ path: `shots/film-load-${i}.png` }); }
await wait(2500);
await p.mouse.move(200, 300); await p.mouse.move(420, 400, { steps: 14 }); await wait(500);
await p.screenshot({ path: 'shots/film-pointer-headline.png' });
await p.mouse.move(1050, 330, { steps: 14 }); await wait(500);
await p.screenshot({ path: 'shots/film-pointer-stage.png' });
await p.evaluate(() => window.scrollTo(0, 5200)); await wait(1800); await p.mouse.move(520, 420, { steps: 10 }); await wait(700);
await p.screenshot({ path: 'shots/film-scrolled-dock.png' });
console.log('dock visible at top:', await p.evaluate(() => { window.scrollTo(0, 0); return null; }), await (async () => { await wait(900); return p.evaluate(() => getComputedStyle(document.querySelector('.dock')).opacity); })(), '| after scroll:', await (async () => { await p.evaluate(() => window.scrollTo(0, 900)); await wait(900); return p.evaluate(() => getComputedStyle(document.querySelector('.dock')).opacity); })());
console.log('nav has view switch:', await p.evaluate(() => !!document.querySelector('.nav [data-view-btn]')), '| split words in h1:', await p.evaluate(() => document.querySelectorAll('.hero h1 .w').length), '| letters:', await p.evaluate(() => document.querySelectorAll('.hero h1 .c').length), '| h1 text intact:', await p.evaluate(() => document.querySelector('.hero h1').textContent.replace(/\s+/g, ' ').trim()));
console.log(errs.length ? errs.join('\n') : 'no errors');
await b.close();

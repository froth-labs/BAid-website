import puppeteer from 'puppeteer-core';
const sites = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--hide-scrollbars'] });
await Promise.all(sites.map(async (s) => {
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  let status = '';
  try { const r = await page.goto('https://' + s, { waitUntil: 'networkidle2', timeout: 45000 }); status = r?.status(); } catch (e) { console.log(s, 'nav:', e.message.slice(0, 80)); }
  await new Promise(r => setTimeout(r, 2500));
  const name = s.replace(/\//g, '_');
  await page.screenshot({ path: `design/research/${name}.jpg`, type: 'jpeg', quality: 70 });
  await page.evaluate(() => window.scrollTo(0, 900));
  await new Promise(r => setTimeout(r, 1500));
  await page.screenshot({ path: `design/research/${name}-2.jpg`, type: 'jpeg', quality: 70 });
  const info = await page.evaluate(() => {
    const h = document.querySelector('h1'); const cs = h ? getComputedStyle(h) : null; const b = getComputedStyle(document.body);
    return { title: document.title.slice(0,80), h1: h?.innerText.slice(0,140), h1font: cs?.fontFamily.slice(0,50), h1size: cs?.fontSize, h1weight: cs?.fontWeight, h1track: cs?.letterSpacing, bodyBg: b.backgroundColor, h2s: [...document.querySelectorAll('h2')].slice(0,8).map(e=>e.innerText.slice(0,60)) };
  });
  console.log(s, status, JSON.stringify(info));
  await page.close();
}));
await browser.close();

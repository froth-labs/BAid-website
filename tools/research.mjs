import puppeteer from 'puppeteer-core';
const sites = ['turbopuffer.com','resend.com','linear.app','modal.com','neon.com','vercel.com'];
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--hide-scrollbars'] });
await Promise.all(sites.map(async (s) => {
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  try {
    await page.goto('https://' + s, { waitUntil: 'networkidle2', timeout: 45000 });
  } catch (e) { console.log(s, 'nav:', e.message.slice(0, 80)); }
  await new Promise(r => setTimeout(r, 2500));
  await page.screenshot({ path: `design/research/${s}.jpg`, type: 'jpeg', quality: 70 });
  // second fold
  await page.evaluate(() => window.scrollTo(0, 900));
  await new Promise(r => setTimeout(r, 1200));
  await page.screenshot({ path: `design/research/${s}-2.jpg`, type: 'jpeg', quality: 70 });
  const info = await page.evaluate(() => {
    const h = document.querySelector('h1'); const cs = h ? getComputedStyle(h) : null;
    const b = getComputedStyle(document.body);
    return { h1: h?.innerText.slice(0,120), h1font: cs?.fontFamily.slice(0,60), h1size: cs?.fontSize, h1weight: cs?.fontWeight, h1track: cs?.letterSpacing, bodyBg: b.backgroundColor, bodyFont: b.fontFamily.slice(0,60), bodySize: b.fontSize };
  });
  console.log(s, JSON.stringify(info));
  await page.close();
}));
await browser.close();

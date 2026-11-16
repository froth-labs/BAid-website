// OG images: a 1200 x 630 capture of /_og/, where the mark is a canvas render of the 3D logo.
// Writes src/assets/og/<mode>-<page>.png for both modes; the build copies the right set to /og/.
//   node tools/og.mjs      (needs both servers: teaser on 8120, launch preview on 8121)
import fs from 'node:fs';
import puppeteer from 'puppeteer-core';

const targets = { teaser: process.env.TEASER_URL || 'http://localhost:8120', launch: process.env.LAUNCH_URL || 'http://localhost:8121' };
fs.mkdirSync('src/assets/og', { recursive: true });
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--hide-scrollbars', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const [mode, base] of Object.entries(targets)) {
  for (const slug of ['index', 'agents', 'docs', 'pricing', 'company', 'login']) {
    const page = await browser.newPage();
    await page.setViewport({ width: 1200, height: 630, deviceScaleFactor: 1 });
    try {
      await page.goto(`${base}/_og/?page=${slug}`, { waitUntil: 'networkidle0', timeout: 20000 });
      await page.waitForFunction('window.__ogReady === true', { timeout: 10000 });
      await page.screenshot({ path: `src/assets/og/${mode}-${slug}.png` });
      console.log(`og: ${mode}-${slug}.png`);
    } catch (e) { console.log(`og: skipped ${mode}-${slug} (${e.message.split('\n')[0]})`); }
    await page.close();
  }
}
await browser.close();

// Screenshots of every section: both themes, desktop and phone, plus the Agent view.
//   node tools/shots.mjs <baseUrl> <label> [outDir] [--only=hero,scrolly,stories] [--theme=dark] [--vp=desktop] [--reduce=1] [--nowebgl=1]
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import { chromePath } from './chrome.mjs';

const args = process.argv.slice(2), flags = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')));
const [base = 'http://localhost:8120', label = 'teaser', outDir = 'shots'] = args.filter((a) => !a.startsWith('--'));
const VPS = { desktop: { width: 1440, height: 900, deviceScaleFactor: 1 }, phone: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } };
const themes = flags.theme ? [flags.theme] : ['dark', 'light'], vps = flags.vp ? [flags.vp] : ['desktop', 'phone'];
const only = flags.only ? flags.only.split(',') : null, want = (k) => !only || only.includes(k);
fs.mkdirSync(outDir, { recursive: true });

const browser = await puppeteer.launch({ executablePath: chromePath, headless: 'new', args: ['--hide-scrollbars', ...(flags.nowebgl ? ['--disable-3d-apis'] : ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])] });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const log = [];

for (const vp of vps) for (const theme of themes) {
  const page = await browser.newPage();
  page.on('pageerror', (e) => log.push(`[${vp}/${theme}] pageerror: ${e.message}`));
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) log.push(`[${vp}/${theme}] ${m.type()}: ${m.text()}`); });
  page.on('requestfailed', (r) => log.push(`[${vp}/${theme}] failed: ${r.url()}`));
  page.on('request', (r) => { if (!r.url().startsWith(base) && !r.url().startsWith('data:')) log.push(`[${vp}/${theme}] EXTERNAL REQUEST: ${r.url()}`); });
  await page.setViewport(VPS[vp]);
  // --reduce=1 presses the site's own Reduce motion switch (the OS setting is ignored on purpose); it also emulates the OS setting to prove that
  if (flags.reduce) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await page.evaluateOnNewDocument((t, r) => { try { localStorage.setItem('baid-theme', t); localStorage.setItem('baid-view', 'human'); if (r) localStorage.setItem('baid-motion', 'reduce'); else localStorage.removeItem('baid-motion'); } catch {} }, theme, !!flags.reduce);
  const name = (s) => path.join(outDir, `${label}-${vp}-${theme}-${s}.png`);
  const demo = (v) => page.evaluate((x) => window.__baidDemo && window.__baidDemo.set(x), v);

  // ---- home ----
  await page.goto(base + '/', { waitUntil: 'networkidle0' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForSelector('.fig.is-3d', { timeout: flags.reduce || flags.nowebgl ? 1500 : 6000 }).catch(() => log.push(`[${vp}/${theme}] 3D mark did not start (SVG fallback shown)`));
  if (want('hero')) {
    await demo(0); await wait(2600); await page.screenshot({ path: name('home-00-hero-behind') });
    await demo(1); await wait(2600); await page.screenshot({ path: name('home-00-hero-ahead') });
    const fig = await page.$('.fig'); await fig.evaluate((el) => el.scrollIntoView({ block: 'center' })); await wait(900); await fig.screenshot({ path: name('home-00-figure') });
    await demo(0); await page.evaluate(() => window.scrollTo(0, 0));
  }
  if (want('scrolly')) {
    const s = await page.$('[data-scrolly]');
    if (s) for (const [i, k] of [0.1, 0.38, 0.63, 0.97].entries()) {
      await page.evaluate((el, f) => { const r = el.getBoundingClientRect(), st = el.querySelector('.scrolly-sticky'); window.scrollTo(0, window.scrollY + r.top - 60 + f * (r.height - st.offsetHeight)); }, s, k);
      await wait(1100); await page.screenshot({ path: name(`home-01-explainer-${i + 1}`) });
    }
  }
  const secs = await page.$$('main > section:not(.hero):not(.scrolly)');
  for (let i = 0; i < secs.length; i++) {
    const id = (await secs[i].evaluate((el) => el.id || el.className.split(' ')[0])) || `s${i}`;
    if (!want(id)) continue;
    await secs[i].evaluate((el) => el.scrollIntoView({ block: 'start' })); await wait(1300);
    await secs[i].screenshot({ path: name(`home-${String(i + 2).padStart(2, '0')}-${id}`) });
  }
  if (want('footer')) { const f = await page.$('footer'); await f.evaluate((el) => el.scrollIntoView({ block: 'end' })); await wait(1300); await f.screenshot({ path: name('home-98-footer') }); }
  if (want('chat')) { await page.evaluate(() => document.querySelector('[data-chat-toggle]').click()); await wait(400); await page.screenshot({ path: name('home-99-chat') }); await page.evaluate(() => document.querySelector('[data-chat-toggle]').click()); }
  if (want('menu')) {
    await page.evaluate(() => window.scrollTo(0, 0)); await wait(200);
    const sel = vp === 'desktop' ? '.menu-btn' : '[data-sheet-open]';
    await page.evaluate((q) => document.querySelector(q).click(), sel); await wait(500);
    await page.screenshot({ path: name('home-99-menu') }); await page.evaluate((q) => document.querySelector(q).click(), sel);
  }
  if (want('agentview')) {
    await page.evaluate(() => { window.scrollTo(0, 0); document.querySelector('[data-view-btn="agent"]').click(); }); await wait(250);
    await page.screenshot({ path: name('home-agent-view') });
    await page.evaluate(() => document.querySelector('[data-view-btn="human"]').click());
  }
  if (vp === 'desktop' && want('palette')) { await page.keyboard.down('Meta'); await page.keyboard.press('k'); await page.keyboard.up('Meta'); await wait(300); await page.screenshot({ path: name('home-palette') }); await page.keyboard.press('Escape'); }

  // ---- other pages ----
  for (const slug of ['agents', 'docs', 'pricing', 'company', 'login']) {
    if (!want('pages') && !want(slug)) continue;
    await page.goto(`${base}/${slug}`, { waitUntil: 'networkidle0' }); await page.evaluate(() => document.fonts.ready); await wait(900);
    await page.screenshot({ path: name(`${slug}-1-top`) });
    await page.evaluate(() => window.scrollTo(0, Math.min(document.body.scrollHeight * 0.4, 1500))); await wait(1100);
    await page.screenshot({ path: name(`${slug}-2-mid`) });
  }
  await page.close();
}
await browser.close();
console.log(`${fs.readdirSync(outDir).filter((f) => f.startsWith(label + '-')).length} screenshots for "${label}" in ${outDir}/`);
console.log(log.length ? [...new Set(log)].join('\n') : 'no console errors, no failed or external requests');

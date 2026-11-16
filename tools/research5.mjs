// YC company sites: how does the hero arrive, and what follows the mouse?
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--hide-scrollbars', '--enable-unsafe-swiftshader'] });
await Promise.all(process.argv.slice(2).map(async (s) => {
  const p = await b.newPage(); await p.setViewport({ width: 1440, height: 900 });
  const name = s.replace(/[\/.]/g, '_');
  try {
    await p.goto('https://' + s, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await new Promise((r) => setTimeout(r, 350)); await p.screenshot({ path: `design/research/yc-${name}-0early.jpg`, type: 'jpeg', quality: 55 });
    await new Promise((r) => setTimeout(r, 3500)); await p.mouse.move(500, 400); await p.mouse.move(760, 430, { steps: 12 }); await new Promise((r) => setTimeout(r, 500));
    await p.screenshot({ path: `design/research/yc-${name}-1settled.jpg`, type: 'jpeg', quality: 60 });
    const info = await p.evaluate(() => {
      const h = document.querySelector('h1'), cs = h ? getComputedStyle(h) : null, all = [...document.querySelectorAll('*')];
      return { h1: h ? h.innerText.replace(/\s+/g, ' ').slice(0, 90) : '', h1size: cs?.fontSize, h1weight: cs?.fontWeight, h1spans: h ? h.querySelectorAll('span').length : 0, anims: document.getAnimations().length, canvas: document.querySelectorAll('canvas').length, video: document.querySelectorAll('video').length,
        navItems: [...document.querySelectorAll('header a, header button, nav a, nav button')].map((e) => e.innerText.trim()).filter((t) => t && t.length < 20).slice(0, 12).join(' | '),
        fixedBottom: all.filter((e) => { const c = getComputedStyle(e); return c.position === 'fixed' && parseFloat(c.bottom) < 60 && e.offsetHeight < 120 && e.offsetHeight > 20; }).length,
        cursorNone: all.some((e) => getComputedStyle(e).cursor === 'none'), sections: document.querySelectorAll('section').length, h: document.body.scrollHeight };
    });
    console.log(s, JSON.stringify(info));
  } catch (e) { console.log(s, 'failed:', e.message.slice(0, 70)); }
  await p.close();
}));
await b.close();

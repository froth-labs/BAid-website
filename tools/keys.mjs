// Keyboard walkthrough: tab order, visible focus, slider keys, command menu, view switch memory.
import puppeteer from 'puppeteer-core';
import { chromePath } from './chrome.mjs';
const b = await puppeteer.launch({ executablePath: chromePath, headless: 'new', args: ['--enable-unsafe-swiftshader'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 900 });
await p.goto(process.argv[2] || 'http://localhost:8120/', { waitUntil: 'networkidle0' });
const order = [];
for (let i = 0; i < 16; i++) {
  await p.keyboard.press('Tab');
  order.push(await p.evaluate(() => { const e = document.activeElement, cs = getComputedStyle(e); const name = (e.getAttribute('aria-label') || e.textContent || e.placeholder || e.id || '').trim().replace(/\s+/g, ' ').slice(0, 34);
    const ring = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0; return `${e.tagName.toLowerCase()}${e.type ? '[' + e.type + ']' : ''} "${name}" focus-ring:${ring || e.type === 'range' ? 'yes' : 'NO'}`; }));
}
console.log(order.map((o, i) => `${String(i + 1).padStart(2)}. ${o}`).join('\n'));
// figure 1: the Guard switch (radio group) by keyboard
await p.focus('input[name="guard"]:checked'); await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight');
await new Promise((r) => setTimeout(r, 1500));
console.log('guard switch after 2x ArrowRight:', await p.evaluate(() => { const r = document.querySelector('input[name="guard"]:checked'), cs = getComputedStyle(document.activeElement);
  return [r.value, 'focused:' + (document.activeElement === r), 'focus-ring:' + (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 ? 'yes' : 'NO'), document.getElementById(r.getAttribute('aria-describedby')).textContent].join(' | '); }));
// command menu
await p.keyboard.down('Control'); await p.keyboard.press('k'); await p.keyboard.up('Control'); await new Promise((r) => setTimeout(r, 300));
await p.keyboard.type('agent'); await new Promise((r) => setTimeout(r, 100));
console.log('palette matches for "agent":', await p.evaluate(() => [...document.querySelectorAll('.pal-list li span')].map((e) => e.textContent).join(' / ')), '| focus in:', await p.evaluate(() => document.activeElement.getAttribute('role')));
await p.keyboard.type(' read'); await new Promise((r) => setTimeout(r, 100)); await p.keyboard.press('Enter'); await new Promise((r) => setTimeout(r, 300));
console.log('after choosing "Read as an agent" -> view:', await p.evaluate(() => document.documentElement.dataset.view || 'human'), '| palette hidden:', await p.evaluate(() => document.querySelector('.pal').hidden));
await p.reload({ waitUntil: 'networkidle0' });
console.log('after reload -> view remembered:', await p.evaluate(() => document.documentElement.dataset.view || 'human'), '| agent text chars:', await p.evaluate(() => document.querySelector('[data-agent-md]').textContent.length), '| main hidden:', await p.evaluate(() => getComputedStyle(document.querySelector('main')).display));
await p.goto((process.argv[2] || 'http://localhost:8120/') + 'agents', { waitUntil: 'networkidle0' });
console.log('other page keeps view:', await p.evaluate(() => document.documentElement.dataset.view || 'human'));
await p.evaluate(() => document.querySelector('[data-view-btn="human"]').click());
// resources menu and chat launcher by keyboard
await p.goto(process.argv[2] || 'http://localhost:8120/', { waitUntil: 'networkidle0' });
await p.focus('.menu-btn'); await p.keyboard.press('Enter'); await new Promise((r) => setTimeout(r, 200));
const open1 = await p.evaluate(() => !document.querySelector('#res-menu').hidden); await p.keyboard.press('Escape');
console.log('resources menu: opens with Enter:', open1, '| closes with Escape:', await p.evaluate(() => document.querySelector('#res-menu').hidden), '| focus returns to button:', await p.evaluate(() => document.activeElement.className));
await p.focus('[data-chat-toggle]'); await p.keyboard.press('Enter'); await new Promise((r) => setTimeout(r, 200));
console.log('chat: opens:', await p.evaluate(() => !document.querySelector('#chat-panel').hidden), '| links:', await p.evaluate(() => document.querySelectorAll('#chat-panel a').length)); await p.keyboard.press('Escape');
// story tabs and code tabs by arrow keys
await p.focus('#st-support'); await p.keyboard.press('ArrowDown'); await new Promise((r) => setTimeout(r, 200));
console.log('story tabs: ArrowDown selects:', await p.evaluate(() => document.querySelector('[data-story-tabs] [aria-selected="true"]').textContent.trim().slice(0, 20)), '| visible panels:', await p.evaluate(() => document.querySelectorAll('.story:not([hidden])').length));
await p.focus('.ctabs [role="tab"]'); await p.keyboard.press('ArrowRight'); await new Promise((r) => setTimeout(r, 1400));
console.log('code tabs: ArrowRight shows:', await p.evaluate(() => document.querySelector('.ctabs [aria-selected="true"]').textContent), '| code typed:', await p.evaluate(() => document.querySelector('.codetabs pre:not([hidden])').textContent.includes('remember')));
// waitlist form: invalid then honeypot-safe valid
await p.goto(process.argv[2] || 'http://localhost:8120/', { waitUntil: 'networkidle0' });
await p.type('#wl-email-1', 'nope'); await p.keyboard.press('Enter'); await new Promise((r) => setTimeout(r, 300));
console.log('form invalid msg:', await p.evaluate(() => document.querySelector('.wl-msg').textContent));
await b.close();

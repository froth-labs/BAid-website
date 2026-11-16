// Contact sheet of screenshots matching a prefix: node tools/sheet.mjs <prefix> [thumbWidth] [sheetWidth]
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
const [prefix, tw = '330', sw = '1720'] = process.argv.slice(2);
const dir = path.resolve(process.env.SHEET_DIR || 'shots'), files = fs.readdirSync(dir).filter((f) => f.startsWith(prefix) && f.endsWith('.png') && !f.startsWith('sheet-')).sort();
const html = `<body style="margin:0;background:#555;display:flex;flex-wrap:wrap;gap:10px;padding:10px;align-items:flex-start;font:11px monospace;color:#fff">${files.map((f) => `<figure style="margin:0;width:${tw}px"><img src="file://${dir}/${f}" style="width:100%;display:block"><figcaption>${f.replace(prefix, '').replace('.png', '')}</figcaption></figure>`).join('')}</body>`;
const tmp = path.join(dir, `sheet-${prefix}.html`); fs.writeFileSync(tmp, html);
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--allow-file-access-from-files'] });
const p = await b.newPage(); await p.setViewport({ width: +sw, height: 900 }); await p.goto('file://' + tmp, { waitUntil: 'load' });
await p.screenshot({ path: path.join(dir, `sheet-${prefix}.png`), fullPage: true }); await b.close(); fs.unlinkSync(tmp);
console.log(`sheet-${prefix}.png: ${files.length} images`);

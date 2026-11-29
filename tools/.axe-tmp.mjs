import fs from 'node:fs';
import puppeteer from 'puppeteer-core';
import { chromePath } from './chrome.mjs';
const axeSrc = fs.readFileSync('/private/tmp/claude-501/ax/node_modules/axe-core/axe.min.js','utf8');
const b = await puppeteer.launch({ executablePath: chromePath, headless:'new', args:['--enable-unsafe-swiftshader'] });
const wait = ms => new Promise(r=>setTimeout(r,ms));
for (const vp of [{width:1440,height:900},{width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:2}])
for (const theme of ['dark','light']) for (const pg of ['','agents','company','docs','login','pricing']) {
  const p = await b.newPage(); await p.setViewport(vp);
  await p.evaluateOnNewDocument(t=>{try{localStorage.setItem('baid-theme',t);localStorage.setItem('baid-view','human');}catch{}},theme);
  await p.goto('http://localhost:8120/'+pg,{waitUntil:'networkidle0'}); await wait(2500);
  // scroll through to trigger reveals
  await p.evaluate(async()=>{for(let y=0;y<document.body.scrollHeight;y+=500){window.scrollTo(0,y);await new Promise(r=>setTimeout(r,120));} window.scrollTo(0,0);});
  await wait(2500);
  await p.evaluate(axeSrc);
  const r = await p.evaluate(()=>axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']}}));
  console.log(`## ${vp.width} ${theme} /${pg}: ${r.violations.length} violations`);
  for (const v of r.violations) console.log(' ',v.id,v.impact,v.nodes.length,v.nodes.slice(0,3).map(n=>n.target.join(' ')+' :: '+(n.any[0]?.message||n.all[0]?.message||'').slice(0,110)).join(' || '));
  await p.close();
}
await b.close();

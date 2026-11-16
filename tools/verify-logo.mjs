import fs from 'node:fs';
import { PNG } from 'pngjs';
import { LOGO, strokeVertices, centreline, samplePath } from '../src/logo-geometry.mjs';
const png = PNG.sync.read(fs.readFileSync('brand/logo-echo-warm-square.png'));
const S = png.width;
const lum = (x, y) => { const i = (y * S + x) * 4; return (png.data[i] + png.data[i+1] + png.data[i+2]) / 3; };
const mask = (n) => { const k = S/n, m = new Uint8Array(n*n); for (let y=0;y<n;y++) for (let x=0;x<n;x++) m[y*n+x] = lum(Math.floor((x+.5)*k), Math.floor((y+.5)*k)) < 40 ? 1 : 0; return m; };
function dseg(px,py,a,b){ const vx=b[0]-a[0], vy=b[1]-a[1]; let t=((px-a[0])*vx+(py-a[1])*vy)/(vx*vx+vy*vy); t=Math.max(0,Math.min(1,t)); return Math.hypot(px-a[0]-t*vx, py-a[1]-t*vy); }
const toG = (p) => ({ ...LOGO, r: p[8], centre: [p[6], p[7]], a: { start: [p[0], p[1]], lengths: [p[2], p[3], p[4], p[5]] } });
function iou(p, m, n) { const g = toG(p); const polys = strokeVertices(g).map(V => samplePath(centreline(V, g.r), 6)); const k = S/n; let inter=0, uni=0;
  for (let y=0;y<n;y++) for (let x=0;x<n;x++) { const px=(x+.5)*k, py=(y+.5)*k; let d=1e9; for (const P of polys) for (let i=0;i<P.length-1;i++){ d=Math.min(d,dseg(px,py,P[i],P[i+1])); if(d<g.r-8)break; } const a=d<=g.r?1:0,b=m[y*n+x]; inter+=a&b; uni+=a|b; } return inter/uni; }
let p = [LOGO.a.start[0], LOGO.a.start[1], ...LOGO.a.lengths, LOGO.centre[0], LOGO.centre[1], LOGO.r];
if (process.argv[2] === 'fit') {
  for (const n of [256, 512]) { const m = mask(n); let best = iou(p,m,n), step = n===256?3:1; console.log('start', n, best.toFixed(4));
    while (step >= 0.25) { let imp=false; for (let i=0;i<p.length;i++) for (const s of [step,-step]) { const q=p.slice(); q[i]+=s; const v=iou(q,m,n); if (v>best+1e-6){best=v;p=q;imp=true;} } if(!imp) step/=2; }
    console.log('n',n,'iou',best.toFixed(4), JSON.stringify(p.map(v=>+v.toFixed(2)))); }
} else { const n = 512; console.log('iou', iou(p, mask(n), n).toFixed(4)); }

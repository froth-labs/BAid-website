// Fits two round-capped, round-joined polylines to the black mark in the brand PNG.
import fs from 'node:fs';
import { PNG } from 'pngjs';
const png = PNG.sync.read(fs.readFileSync('brand/logo-echo-warm-square.png'));
const S = png.width, N = 256, k = S / N;
const lum = (x, y) => { const i = (y * S + x) * 4; return (png.data[i] + png.data[i+1] + png.data[i+2]) / 3; };
// colour census
const census = {}; for (let i = 0; i < png.data.length; i += 4) { const c = [png.data[i], png.data[i+1], png.data[i+2]].map(v => v.toString(16).padStart(2,'0')).join(''); census[c] = (census[c]||0)+1; }
console.log('top colours', Object.entries(census).sort((a,b)=>b[1]-a[1]).slice(0,5));
function mask(n) { const kk = S / n; const m = new Uint8Array(n*n); for (let y=0;y<n;y++) for (let x=0;x<n;x++) m[y*n+x] = lum(Math.floor((x+.5)*kk), Math.floor((y+.5)*kk)) < 40 ? 1 : 0; return m; }
function dseg(px,py,ax,ay,bx,by){ const vx=bx-ax, vy=by-ay; let t=((px-ax)*vx+(py-ay)*vy)/(vx*vx+vy*vy); t=Math.max(0,Math.min(1,t)); const dx=px-ax-t*vx, dy=py-ay-t*vy; return Math.sqrt(dx*dx+dy*dy); }
function iou(p, m, n) { const kk = S/n; const r = p[20]/2; let inter=0, uni=0;
  for (let y=0;y<n;y++) for (let x=0;x<n;x++) { const px=(x+.5)*kk, py=(y+.5)*kk; let d=1e9;
    for (let s=0;s<2;s++) for (let i=0;i<4;i++) { const o=s*10+i*2; d=Math.min(d,dseg(px,py,p[o],p[o+1],p[o+2],p[o+3])); }
    const a = d<=r?1:0, b=m[y*n+x]; inter+=a&b; uni+=a|b; }
  return inter/uni; }
const A = [585,302, 460,237, 365,300, 565,437, 710,360];
const c = [511.5,476];
let p = [...A, ...A.map((v,i)=> 2*c[i%2]-v), 75];
for (const n of [128, 256, 512]) {
  const m = mask(n); let best = iou(p,m,n); let step = n===128?12:n===256?4:1.5;
  while (step > (n===512?0.2:0.8)) { let improved=false;
    for (let i=0;i<p.length;i++) for (const s of [step,-step]) { const q=p.slice(); q[i]+=s; const v=iou(q,m,n); if (v>best+1e-6){best=v;p=q;improved=true;} }
    if(!improved) step/=2; }
  console.log('n',n,'iou',best.toFixed(4));
}
console.log(JSON.stringify(p.map(v=>+v.toFixed(1))));
const seg=(o)=>{ const out=[]; for(let i=0;i<4;i++){ const dx=p[o+i*2+2]-p[o+i*2], dy=p[o+i*2+3]-p[o+i*2+1]; out.push({len:Math.hypot(dx,dy).toFixed(1), ang:(Math.atan2(dy,dx)*180/Math.PI).toFixed(1)}); } return out; };
console.log('A', seg(0)); console.log('B', seg(10));
// echo offsets: find vertical offset of grey layers by scanning a column through a cap
for (const [x] of [[710],[313]]) { let runs=[], prev=null, start=0; for (let y=0;y<S;y++){ const i=(y*S+x)*4; const c=[png.data[i],png.data[i+1],png.data[i+2]].join(','); if(c!==prev){ if(prev!==null) runs.push([prev,start,y-1]); prev=c; start=y; } } console.log('col',x, runs.filter(r=>r[2]-r[1]>3).map(r=>r.join(' ')).join(' | ')); }

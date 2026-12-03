// Background art plates, drawn in code (Canvas 2D in headless Chrome). Philosophy: design/art-philosophy.md.
// Writes media-raw/<id>.png at 2800x1600; then run node tools/media.mjs to make the site files.
// Usage: node tools/art.mjs [id ...]
// Each plate: ground #0A0A0B, marks in bone/ash at low alpha, exactly one #FF4F1A element (the stale write),
// the subject in the right third and the left 55% calm. No text, glow or gradient wash.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { chromePath } from './chrome.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'media-raw');
// Seeds are recorded here so every plate redraws exactly; change one to reroll that plate on purpose.
const SEEDS = { 'hero-bg': 4412, problem: 1709, guard: 2611, 'bg-next': 3307, 'bg-numbers': 5023, 'bg-waitlist': 6151 };
const want = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SEEDS);
for (const id of want) if (!(id in SEEDS)) { console.error(`unknown id "${id}" (expected ${Object.keys(SEEDS).join(', ')})`); process.exit(1); }

// Runs inside the page. Returns the PNG as a data URL plus the self-check numbers.
function draw(id, seed) {
  const W = 2800, H = 1600;
  let s = seed >>> 0; // mulberry32
  const R = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const r = (a, b) => a + (b - a) * R(), j = (k) => (R() + R() + R() - 1.5) * k; // j: soft jitter, about +-k
  const BONE = (a) => `rgba(242,237,228,${a})`, ASH = (a) => `rgba(138,134,126,${a})`, ORANGE = '#FF4F1A', GROUND = '#0A0A0B';
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
  const out = mk(), o = out.getContext('2d'), lay = mk(), x = lay.getContext('2d');
  x.lineCap = 'round'; x.lineJoin = 'round';
  const poly = (pts) => { x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke(); };
  const bz = (p, t) => { const u = 1 - t; return [0, 1].map((k) => u * u * u * p[0][k] + 3 * u * u * t * p[1][k] + 3 * u * t * t * p[2][k] + t * t * t * p[3][k]); };
  const curve = (p, t0 = 0, t1 = 1, n = 90) => Array.from({ length: n + 1 }, (_, i) => bz(p, t0 + (t1 - t0) * (i / n)));
  let fade = [1400, 1900]; // the layer fades in from left to right between these x values
  let accent = null; // the one orange element, drawn last, on top

  const plates = {
    // A version stack receding to the right; one slab sits out of sequence.
    'hero-bg'() {
      const N = 24, slabs = [];
      let cx = 1800;
      for (let i = 0; i < N; i++) { const k = Math.pow(0.968, i); slabs.push({ i, cx, cy: 800 - i * 7, k }); cx += 44 * k; }
      const quad = ({ cx, cy, k }) => { const w = 300 * k, h = 720 * k, rise = w * 0.46;
        return [[cx - w / 2, cy - h / 2 + rise / 2], [cx + w / 2, cy - h / 2 - rise / 2], [cx + w / 2, cy + h / 2 - rise / 2], [cx - w / 2, cy + h / 2 + rise / 2]]; };
      const odd = 10; slabs[odd].cy -= 64; slabs[odd].cx += 10;
      // drawn back to front, each slab filled with ground so the ones in front cover it; the odd slab is drawn
      // in its place in depth (past the fade, so drawing it before the mask leaves it at full strength)
      for (let i = N - 1; i >= 0; i--) {
        const q = quad(slabs[i]);
        x.fillStyle = GROUND; x.beginPath(); q.forEach(([a, b], n) => (n ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); x.fill();
        x.lineWidth = i === odd ? 2.2 : 1.5;
        x.strokeStyle = i === odd ? ORANGE : (i ? ASH : BONE)(0.62 - (i / N) * 0.42); poly([...q, q[0]]);
        if (i === 0) { x.strokeStyle = ASH(0.22); for (let f = 1; f <= 6; f++) { const t = f / 7; poly([[q[0][0], q[0][1] + (q[3][1] - q[0][1]) * t], [q[1][0], q[1][1] + (q[2][1] - q[1][1]) * t]]); } }
      }
      accent = () => {};
    },

    // Two write traces sampled many times; one segment of B is overwritten.
    problem() {
      const X0 = 1300, X1 = 2700, AMP = 120;
      const lane = (y, pulses) => { const p = [[X0, y]]; for (const [a, b, h = AMP] of pulses) p.push([a, y], [a, y - h], [b, y - h], [b, y]); p.push([X1, y]); return p; };
      const bundle = (pts, n, a) => { x.lineWidth = 1.2; x.strokeStyle = BONE(a); for (let k = 0; k < n; k++) { const dy = j(1.6); poly(pts.map(([px, py]) => [px + j(0.8), py + dy + j(0.6)])); } };
      const A = 640, B = 980, gone = [2070, 2250];
      bundle(lane(A, [[1560, 1700], [1830, 1890], [2010, 2290], [2420, 2520]]), 26, 0.05);
      bundle([...lane(B, [[1620, 1760], [1900, 1960]]), [gone[0], B]], 26, 0.05);
      bundle([[gone[1], B], ...lane(B, [[2400, 2470]]).slice(1).filter(([px]) => px > gone[1])], 26, 0.05);
      x.setLineDash([3, 9]); x.lineWidth = 1.2; x.strokeStyle = ASH(0.5); poly([[gone[0], B], [gone[0], B - AMP], [gone[1], B - AMP], [gone[1], B]]); x.setLineDash([]);
      accent = () => { x.strokeStyle = ORANGE; x.lineWidth = 2.2; poly([[gone[0], B], [gone[0], B - AMP * 0.55], [gone[1], B - AMP * 0.55], [gone[1], B]]); };
    },

    // Traces pass through a gate; one is stopped at it.
    guard() {
      const G = 2080, N = 15, stop = 9;
      x.lineWidth = 1.3;
      const paths = Array.from({ length: N }, (_, i) => { const t = i / (N - 1), y0 = 360 + t * 880 + j(10), yg = 650 + t * 300, y1 = 470 + t * 660;
        return [[[1350, y0], [1780, y0], [1880, yg], [G, yg]], [[G, yg], [2280, yg], [2380, y1], [2700, y1]]]; });
      paths.forEach(([a, b], i) => { for (let k = 0; k < 5; k++) { x.strokeStyle = ASH(0.16); const d = j(1.2); const m = (p) => p.map(([px, py]) => [px, py + d]);
        poly(curve(m(a), 0, i === stop ? 0.78 : 1)); if (i !== stop) poly(curve(m(b))); } });
      x.strokeStyle = BONE(0.38); x.lineWidth = 1.5;
      for (const dx of [-9, 9]) { poly([[G + dx, 600], [G + dx, 1000]]); }
      accent = () => { const a = paths[stop][0]; x.strokeStyle = ORANGE; x.lineWidth = 2.2; poly(curve(a, 0.78, 1, 30)); poly([[G - 9, a[3][1] - 16], [G - 9, a[3][1] + 16]]); };
    },

    // Many paths converge into one set; one does not arrive.
    'bg-next'() {
      const N = 44, M = [2180, 800], late = 13;
      x.lineWidth = 1.3;
      const paths = Array.from({ length: N }, (_, i) => { const y0 = 250 + (i / (N - 1)) * 1100 + j(6), x0 = 1400 + r(-40, 40), ym = M[1] + (y0 - M[1]) * 0.05;
        return [[x0, y0], [x0 + 420, y0], [M[0] - 300, ym], [M[0], ym]]; });
      x.strokeStyle = ASH(0.2);
      paths.forEach((p, i) => poly(i === late ? curve(p, 0, 0.74) : [...curve(p), [2700, p[3][1]]]));
      accent = () => { x.strokeStyle = ORANGE; x.lineWidth = 2.2; poly(curve(paths[late], 0.6, 0.74, 20)); };
    },

    // An even density field; nothing countable.
    'bg-numbers'() {
      const gap = 13, len = 6;
      x.lineWidth = 1.2;
      for (let py = 230; py < 1370; py += gap) for (let px = 1350; px < 2720; px += gap) {
        const cx = px + j(3), cy = py + j(3), ang = -1.05 + j(0.1);
        x.strokeStyle = BONE(0.13 + R() * 0.07);
        poly([[cx - Math.cos(ang) * len / 2, cy - Math.sin(ang) * len / 2], [cx + Math.cos(ang) * len / 2, cy + Math.sin(ang) * len / 2]]);
      }
      // the tick sits below the stat row, so it never reads as part of a figure
      accent = () => { const cx = 2250, cy = 1000, ang = -1.05, l = 16; x.fillStyle = GROUND; x.fillRect(cx - 12, cy - 14, 24, 28); x.strokeStyle = ORANGE; x.lineWidth = 2.4; poly([[cx - Math.cos(ang) * l / 2, cy - Math.sin(ang) * l / 2], [cx + Math.cos(ang) * l / 2, cy + Math.sin(ang) * l / 2]]); };
    },

    // A horizon of layers; one seam where the layers do not meet.
    'bg-waitlist'() {
      const HZ = 560, D = 640, K = 30, S = 2120;
      fade = [1350, 1900];
      x.lineWidth = 1.3;
      for (let k = 1; k <= K; k++) {
        const t = k / K, y = HZ + D * Math.pow(t, 1.9), step = D * (Math.pow(t, 1.9) - Math.pow((k - 1) / K, 1.9));
        x.strokeStyle = ASH(0.14 + 0.3 * t);
        poly([[1300, y], [S - 3, y]]); poly([[S + 3, y + step * 0.5], [2720, y + step * 0.5]]);
      }
      x.strokeStyle = BONE(0.42); poly([[1300, HZ], [2720, HZ]]);
      accent = () => { x.strokeStyle = ORANGE; x.lineWidth = 2.2; poly([[S, HZ], [S, HZ + D + 10]]); };
    },
  };

  plates[id]();
  // fade the marks in from the calm left, then lay them on the ground
  x.globalCompositeOperation = 'destination-in';
  const gr = x.createLinearGradient(fade[0], 0, fade[1], 0); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, '#000');
  x.fillStyle = gr; x.fillRect(0, 0, W, H);
  x.globalCompositeOperation = 'source-over';
  accent();
  o.fillStyle = GROUND; o.fillRect(0, 0, W, H); o.drawImage(lay, 0, 0);

  // self-check: orange exists only right of 55%, the left 55% stays near the ground
  const d = o.getImageData(0, 0, W, H).data, cut = Math.round(W * 0.55);
  let orange = 0, orangeLeft = 0, sum = 0, n = 0, maxL = 0;
  for (let i = 0; i < d.length; i += 4) {
    const px = (i / 4) % W, [rr, gg, bb] = [d[i], d[i + 1], d[i + 2]];
    if (rr - gg > 90 && rr > 150) { orange++; if (px < cut) orangeLeft++; }
    if (px < cut) { const l = 0.2126 * rr + 0.7152 * gg + 0.0722 * bb; sum += l; n++; if (l > maxL) maxL = l; }
  }
  return { url: out.toDataURL('image/png'), orange, orangeLeft, leftMean: sum / n, leftMax: maxL };
}

fs.mkdirSync(OUT, { recursive: true });
const browser = await puppeteer.launch({ executablePath: chromePath, headless: 'new' });
let bad = 0;
try {
  const page = await browser.newPage();
  for (const id of want) {
    const res = await page.evaluate(draw, id, SEEDS[id]);
    const ok = res.orange > 0 && res.orangeLeft === 0 && res.leftMean < 13 && res.leftMax < 60;
    if (!ok) bad++;
    fs.writeFileSync(path.join(OUT, `${id}.png`), Buffer.from(res.url.split(',')[1], 'base64'));
    console.log(`${id.padEnd(12)} seed ${SEEDS[id]}  orange px ${res.orange} (left ${res.orangeLeft})  left 55%: mean ${res.leftMean.toFixed(1)} max ${res.leftMax.toFixed(0)}  ${ok ? 'ok' : 'CHECK FAILED'}`);
  }
} finally { await browser.close(); }
if (bad) { console.error(`${bad} plate(s) failed the self-check`); process.exit(1); }

// The hero's ripple field (design/art-philosophy.md, "The live field"): a loose seeded grid of points joined by
// hairlines. A ring spreads from the pointer (moving, throttled) and from a click or tap; points ride the wave on a
// damped spring, links stretched past SNAP break as it passes and mend behind it. Now and then one breaking link
// turns orange (the stale write), never more than one at a time. A slow ripple starts somewhere every few seconds.
// Canvas 2D, no O(n^2): links are fixed grid neighbours. Paused off-screen and in a hidden tab; under Reduce motion
// it draws one still frame of the settled field. Decoration only: if the canvas fails, the hero keeps its dot grid.
import { reduce } from './motion.js';

const P = {
  seed: 1128, area: 2500, phoneArea: 5000, jitter: 0.2, drop: 0.1, diag: 0.3, // one point per `area` px^2 (half the points on phones)
  speed: 0.36, width: 52, amp: 15, fade: 1 / 520,                 // ring speed px/ms, ring width px, push px, decay per px travelled
  k: 0.075, damp: 0.86,                                            // the spring each point settles on
  snap: 0.24, mend: 0.1,                                           // a link breaks past 24% stretch, re-forms under 10%
  ambient: [4200, 7200], orangeGap: 8000, orangeChance: 0.3, orangeMs: 1500,
  link: 0.1, dot: 0.34, dprMax: 1.5,
};
const mulberry = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

export function init(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const host = canvas.parentElement, root = document.documentElement;
  let w = 0, h = 0, dpr = 1, ox = 0, oy = 0, n = 0, m = 0, raf = 0, seen = true, timer = 0;
  let rx, ry, dx, dy, vx, vy, la, lb, rest, broken, ripples = [], orange = null, lastOrange = -1e9, last = { x: -1e4, y: -1e4, t: 0 };
  let fg = '', accent = '';
  const colours = () => { const cs = getComputedStyle(root); fg = cs.getPropertyValue('--fg').trim(); accent = cs.getPropertyValue('--accent').trim(); };

  function build() {
    const r = canvas.getBoundingClientRect();
    w = r.width; h = r.height; ox = r.left + scrollX; oy = r.top + scrollY;
    dpr = Math.min(devicePixelRatio || 1, P.dprMax);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    const rnd = mulberry(P.seed), sp = Math.sqrt(w < 560 ? P.phoneArea : P.area);
    // one spacing of overscan on every side, so the field runs past the edges instead of stopping short of them
    const cols = Math.ceil(w / sp) + 3, rows = Math.ceil(h / sp) + 3;
    n = cols * rows;
    [rx, ry, dx, dy, vx, vy] = Array.from({ length: 6 }, () => new Float32Array(n));
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const p = j * cols + i;
      rx[p] = (i - 1) * sp + (rnd() - 0.5) * 2 * P.jitter * sp; ry[p] = (j - 1) * sp + (rnd() - 0.5) * 2 * P.jitter * sp;
    }
    const A = [], B = [];
    const add = (p, q) => { if (rnd() > P.drop) { A.push(p); B.push(q); } };
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const p = j * cols + i;
      if (i + 1 < cols) add(p, p + 1);
      if (j + 1 < rows) { add(p, p + cols); const r = rnd(); if (r < P.diag / 2) { if (i + 1 < cols) add(p, p + cols + 1); } else if (r < P.diag && i > 0) add(p, p + cols - 1); }
    }
    m = A.length; la = Int32Array.from(A); lb = Int32Array.from(B); rest = new Float32Array(m); broken = new Uint8Array(m);
    for (let e = 0; e < m; e++) rest[e] = Math.hypot(rx[lb[e]] - rx[la[e]], ry[lb[e]] - ry[la[e]]);
    ripples = []; orange = null;
  }

  const ripple = (x, y, amp) => { ripples.push({ x, y, t: performance.now(), amp }); if (ripples.length > 5) ripples.shift(); kick(); };
  const life = (amp) => Math.log(amp) / P.fade; // px travelled until the push is under a pixel; then the loop can rest until the next ring

  function step(now) {
    for (let k = ripples.length - 1; k >= 0; k--) if ((now - ripples[k].t) * P.speed > life(ripples[k].amp)) ripples.splice(k, 1);
    let energy = 0;
    for (let p = 0; p < n; p++) {
      let tx = 0, ty = 0;
      for (const r of ripples) {
        const R = (now - r.t) * P.speed, ex = rx[p] - r.x, ey = ry[p] - r.y, d = Math.hypot(ex, ey) || 1, s = (d - R) / P.width;
        if (s > 3 || s < -3) continue;
        // the derivative of a gaussian ring: points ahead are drawn in, points behind pushed out
        const push = r.amp * Math.exp(-R * P.fade) * -s * 2.33 * Math.exp(-s * s);
        tx += (ex / d) * push; ty += (ey / d) * push;
      }
      vx[p] = (vx[p] + (tx - dx[p]) * P.k) * P.damp; vy[p] = (vy[p] + (ty - dy[p]) * P.k) * P.damp;
      dx[p] += vx[p]; dy[p] += vy[p];
      energy = Math.max(energy, Math.abs(dx[p]) + Math.abs(dy[p]) + Math.abs(vx[p]) + Math.abs(vy[p]));
    }
    for (let e = 0; e < m; e++) {
      const a = la[e], b = lb[e], strain = Math.abs(Math.hypot(rx[b] + dx[b] - rx[a] - dx[a], ry[b] + dy[b] - ry[a] - dy[a]) - rest[e]) / rest[e];
      if (!broken[e] && strain > P.snap) {
        broken[e] = 1;
        const x = rx[a], y = ry[a];
        if (!orange && now - lastOrange > P.orangeGap && x > 0 && x < w && y > 0 && y < h && Math.random() < P.orangeChance) { orange = { e, t: now }; lastOrange = now; }
      } else if (broken[e] && strain < P.mend) broken[e] = 0;
    }
    if (orange && now - orange.t > P.orangeMs) orange = null;
    return energy > 0.03 || ripples.length || orange;
  }

  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = ctx.fillStyle = fg; ctx.lineWidth = 1;
    ctx.globalAlpha = P.link; ctx.beginPath();
    for (let e = 0; e < m; e++) if (!broken[e]) { const a = la[e], b = lb[e]; ctx.moveTo(rx[a] + dx[a], ry[a] + dy[a]); ctx.lineTo(rx[b] + dx[b], ry[b] + dy[b]); }
    ctx.stroke();
    ctx.globalAlpha = P.dot; ctx.beginPath();
    for (let p = 0; p < n; p++) ctx.rect(rx[p] + dx[p] - 0.75, ry[p] + dy[p] - 0.75, 1.5, 1.5);
    ctx.fill();
    if (orange) { // the one stale write: the link snaps in two and fades
      const a = la[orange.e], b = lb[orange.e], k = (performance.now() - orange.t) / P.orangeMs;
      const ax = rx[a] + dx[a], ay = ry[a] + dy[a], bx = rx[b] + dx[b], by = ry[b] + dy[b], g = 0.32 - 0.12 * k;
      ctx.globalAlpha = Math.max(0, 1 - k * k); ctx.strokeStyle = accent; ctx.lineWidth = 1.5; ctx.beginPath();
      ctx.moveTo(ax, ay); ctx.lineTo(ax + (bx - ax) * g, ay + (by - ay) * g);
      ctx.moveTo(bx, by); ctx.lineTo(bx + (ax - bx) * g, by + (ay - by) * g);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  const frame = (now) => { raf = 0; const live = step(now); draw(); if (live && seen && !document.hidden && !reduce.matches) raf = requestAnimationFrame(frame); };
  function kick() { if (!raf && seen && !document.hidden && !reduce.matches) raf = requestAnimationFrame(frame); }
  function still() { cancelAnimationFrame(raf); raf = 0; ripples = []; orange = null; dx.fill(0); dy.fill(0); vx.fill(0); vy.fill(0); broken.fill(0); draw(); }
  function ambient() {
    clearTimeout(timer);
    timer = setTimeout(() => { if (seen && !document.hidden && !reduce.matches) ripple(Math.random() * w, Math.random() * h, P.amp * 0.7); ambient(); }, P.ambient[0] + Math.random() * (P.ambient[1] - P.ambient[0]));
  }

  colours(); build(); draw();
  // the field replaces the static dot grid behind the hero (the grid stays only when this script cannot run)
  const grid = host.querySelector('[data-grid]'); if (grid) grid.remove();
  if (!reduce.matches) setTimeout(() => ripple(w * 0.3, h * 0.45, P.amp), 350); // the hero's entrance: one ring from behind the headline
  ambient();

  let size = `${w}x${h}`;
  new ResizeObserver(() => { const r = canvas.getBoundingClientRect(); if (`${r.width}x${r.height}` === size) return; size = `${r.width}x${r.height}`; build(); draw(); }).observe(canvas);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; kick(); }).observe(canvas);
  document.addEventListener('visibilitychange', kick);
  document.addEventListener('baid:theme', () => { colours(); draw(); });
  reduce.addEventListener('change', () => (reduce.matches ? still() : kick()));
  const at = (e) => [e.pageX - ox, e.pageY - oy];
  host.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' || reduce.matches) return;
    const [x, y] = at(e), now = performance.now();
    if (now - last.t < 320 || Math.hypot(x - last.x, y - last.y) < 120) return; // a ring every 120px of travel at most, three a second
    last = { x, y, t: now }; ripple(x, y, P.amp * 0.6);
  }, { passive: true });
  host.addEventListener('pointerdown', (e) => { if (reduce.matches) return; const [x, y] = at(e); ripple(x, y, P.amp); }, { passive: true });
}

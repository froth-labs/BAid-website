// The page's ripple mesh (design/art-philosophy.md, "The live field"): a loose seeded grid of points joined by hairlines,
// drawn on one fixed viewport canvas behind all content, on every page. The grid lives in page coordinates and scrolls
// with the page, but only the rows around the viewport exist: scrolling recycles rows (each point's jitter and links are
// a hash of its grid cell, so the pattern is the same wherever you are). A ring spreads from the pointer (moving,
// throttled), a click or tap, once on load and from a random visible point every few seconds; points ride the wave on a
// damped spring, links stretched past SNAP break as it passes and mend behind it. Now and then one breaking link turns
// orange (the stale write), never more than one at a time. The mesh is calmer behind text columns and cards (cached
// rects) and full strength in the margins and gaps. Inside the hero's glass panes it is refracted: points are pushed
// through a lens (magnified centre, compressed edges) and drawn brighter, so the pane reads as glass over the field.
// Canvas 2D, no O(n^2). Frames run on GSAP's ticker after Lenis has moved the page, so the mesh never lags the content;
// it draws only while something moves and pauses in a hidden tab. Under Reduce motion: a still mesh that scrolls with
// the page. Decoration only: without it the page is complete.
import { reduce } from './motion.js';
import { gsap } from 'gsap';

const P = {
  seed: 1128, area: 2500, phoneArea: 5000, jitter: 0.2, drop: 0.1, diag: 0.3, spare: 2, // one point per `area` px^2; `spare` rows above and below the viewport
  speed: 0.36, width: 52, amp: 15, fade: 1 / 520,                 // ring speed px/ms, ring width px, push px, decay per px travelled
  k: 0.075, damp: 0.86,                                            // the spring each point settles on
  snap: 0.24, mend: 0.1,                                           // a link breaks past 24% stretch, re-forms under 10%
  ambient: [4200, 7200], orangeGap: 8000, orangeChance: 0.3, orangeMs: 1500,
  link: 0.1, dot: 0.34, dprMax: 1.5,
  calm: 0.3, calmPad: 20, calmFade: 110,                           // alpha behind text and cards; rects grow by calmPad, full strength calmFade px beyond
  // alpha multiplier per bucket: four calm levels, then echo-pane glass, then the front pane
  gain: [0.3, 0.53, 0.77, 1, 2.2, 3.2],
  lens: [1.8, 1.35],                                               // centre magnification (front pane, echo panes); above 2 the edges would fold over
};
// integer hash of a grid cell: the same point and links for the same cell on every visit and after every recycle
const hash = (i, j, s) => {
  let t = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 1442695041) + P.seed) | 0;
  t = Math.imul(t ^ (t >>> 13), 1274126177); t ^= t >>> 16;
  return (t >>> 0) / 4294967296;
};
const clamp = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);

export function init(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const root = document.documentElement, hero = document.querySelector('.hero');
  const glass = [document.querySelector('.hero-glass .hero-copy'), ...document.querySelectorAll('.hero-glass .pane')].filter(Boolean);
  let w = 0, h = 0, dpr = 1, sp = 50, cols = 0, rows = 0, n = 0, m = 0, J0 = 0, on = false, seen = true, timer = 0, until = 0;
  let rx, ry, dx, dy, vx, vy, X, Y, S, lvl, la, lb, rest, broken, ripples = [], orange = null, lastOrange = -1e9, last = { x: -1e4, y: -1e4, t: 0 };
  let fg = '', accent = '', calmRects = [], heroBottom = 0, glassText = [];
  const film = document.querySelector('.hero-video'); // while the hero film (its orange stale write) is in view, the mesh never snaps orange: one orange at a time
  const colours = () => { const cs = getComputedStyle(root); fg = cs.getPropertyValue('--fg').trim(); accent = cs.getPropertyValue('--accent').trim(); };

  // text columns and cards, in page coordinates (the hero is left out: its pane is glass, not calm)
  function measure() {
    const sy = scrollY;
    calmRects = [...document.querySelectorAll('main .wrap > *, .foot .wrap > *')].filter((el) => !el.closest('.hero')).map((el) => {
      const r = el.getBoundingClientRect();
      return [r.left - P.calmPad, r.top + sy - P.calmPad, r.right + P.calmPad, r.bottom + sy + P.calmPad];
    }).filter((r) => r[2] > r[0] && r[3] > r[1]);
    heroBottom = hero ? hero.getBoundingClientRect().bottom + sy : 0;
    // the hero's text, relative to its pane: behind the words the refracted mesh stays at normal strength, so they keep AA contrast
    const f = glass[0] && glass[0].getBoundingClientRect();
    glassText = f ? [...glass[0].children].map((el) => { const r = el.getBoundingClientRect(); return [r.left - f.left - 8, r.top - f.top - 8, r.right - f.left + 8, r.bottom - f.top + 8]; }) : [];
  }

  function build() {
    const r = canvas.getBoundingClientRect();
    w = r.width; h = r.height;
    dpr = Math.min(devicePixelRatio || 1, P.dprMax);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    sp = Math.sqrt(w < 560 ? P.phoneArea : P.area);
    cols = Math.ceil(w / sp) + 3; rows = Math.ceil(h / sp) + 1 + 2 * P.spare; n = cols * rows;
    [rx, ry, dx, dy, vx, vy, X, Y, S] = Array.from({ length: 9 }, () => new Float32Array(n));
    lvl = new Uint8Array(n); la = new Int32Array(n * 3); lb = new Int32Array(n * 3); rest = new Float32Array(n * 3); broken = new Uint8Array(n * 3);
    J0 = Math.floor(scrollY / sp) - P.spare; ripples = []; orange = null;
    layout();
  }

  // place the rows J0 .. J0+rows-1 and their links; mark how calm each point is
  function layout() {
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const p = j * cols + i, J = J0 + j;
      rx[p] = (i - 1) * sp + (hash(i, J, 1) - 0.5) * 2 * P.jitter * sp; ry[p] = J * sp + (hash(i, J, 2) - 0.5) * 2 * P.jitter * sp;
      let d = 1e9; // distance to the nearest text rect, 0 inside one
      for (const c of calmRects) { const ex = Math.max(c[0] - rx[p], 0, rx[p] - c[2]), ey = Math.max(c[1] - ry[p], 0, ry[p] - c[3]); d = Math.min(d, Math.hypot(ex, ey)); if (!d) break; }
      lvl[p] = Math.round(clamp(d / P.calmFade) * 3);
    }
    m = 0;
    const add = (p, q, r) => { if (r > P.drop) { la[m] = p; lb[m] = q; rest[m] = Math.hypot(rx[q] - rx[p], ry[q] - ry[p]); broken[m] = 0; m++; } };
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const p = j * cols + i, J = J0 + j;
      if (i + 1 < cols) add(p, p + 1, hash(i, J, 3));
      if (j + 1 < rows) {
        add(p, p + cols, hash(i, J, 4));
        const r = hash(i, J, 5);
        if (r < P.diag / 2) { if (i + 1 < cols) add(p, p + cols + 1, hash(i, J, 6)); } else if (r < P.diag && i > 0) add(p, p + cols - 1, hash(i, J, 6));
      }
    }
    orange = null;
  }

  // the page scrolled past a row: keep each surviving point's motion, add the new rows at rest
  function recycle(nJ) {
    const k = (nJ - J0) * cols;
    for (const a of [dx, dy, vx, vy]) {
      if (Math.abs(k) >= n) a.fill(0);
      else if (k > 0) { a.copyWithin(0, k); a.fill(0, n - k); } else { a.copyWithin(-k, 0, n + k); a.fill(0, 0, -k); }
    }
    J0 = nJ; layout();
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
    const top = scrollY;
    for (let e = 0; e < m; e++) {
      const a = la[e], b = lb[e], strain = Math.abs(Math.hypot(rx[b] + dx[b] - rx[a] - dx[a], ry[b] + dy[b] - ry[a] - dy[a]) - rest[e]) / rest[e];
      if (!broken[e] && strain > P.snap) {
        broken[e] = 1;
        const x = rx[a], y = ry[a] - top;
        if (!orange && !(film && top < heroBottom) && now - lastOrange > P.orangeGap && x > 0 && x < w && y > 0 && y < h && Math.random() < P.orangeChance) { orange = { e, t: now }; lastOrange = now; }
      } else if (broken[e] && strain < P.mend) broken[e] = 0;
    }
    if (orange && now - orange.t > P.orangeMs) orange = null;
    return energy > 0.03 || ripples.length || orange;
  }

  // the glass panes as lenses, in viewport coordinates (front pane first); read once per frame, only while the hero is on screen
  function lenses(sy) {
    if (sy > heroBottom) return [];
    return glass.map((el, i) => { const r = el.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, cx: (r.left + r.right) / 2, cy: (r.top + r.bottom) / 2, hw: r.width / 2, hh: r.height / 2, mag: P.lens[i ? 1 : 0], bucket: i ? 4 : 5 }; });
  }

  function draw() {
    const sy = scrollY, L = lenses(sy);
    for (let p = 0; p < n; p++) {
      let x = rx[p] + dx[p], y = ry[p] + dy[p] - sy, b = lvl[p] & 3, z = 1;
      for (const g of L) {
        if (x <= g.l || x >= g.r || y <= g.t || y >= g.b) continue;
        // a squarish lens: magnified in the middle, squeezed toward the edges, so lines bend near the frame
        const u = (x - g.cx) / g.hw, v = (y - g.cy) / g.hh, q = Math.sqrt(Math.sqrt(u ** 4 + v ** 4)) || 1e-6, s = g.mag / (1 + (g.mag - 1) * q * q);
        x = g.cx + u * g.hw * s; y = g.cy + v * g.hh * s; b = g.bucket; z = s;
        if (g.bucket === 5 && glassText.some((r) => x > g.l + r[0] && x < g.l + r[2] && y > g.t + r[1] && y < g.t + r[3])) b = 3;
        break;
      }
      X[p] = x; Y[p] = y; S[p] = 1.5 * z; // dots under the glass are magnified too
      lvl[p] = (lvl[p] & 3) | (b << 2); // low bits: calm level, high bits: the bucket drawn this frame
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = ctx.fillStyle = fg; ctx.lineWidth = 1;
    const links = P.gain.map(() => new Path2D()), dots = P.gain.map(() => new Path2D());
    for (let e = 0; e < m; e++) {
      if (broken[e]) continue;
      const a = la[e], c = lb[e], ba = lvl[a] >> 2, bc = lvl[c] >> 2;
      if (Y[a] < -sp && Y[c] < -sp || Y[a] > h + sp && Y[c] > h + sp) continue;
      const path = links[ba > 3 || bc > 3 ? Math.max(ba, bc) : Math.min(ba, bc)];
      path.moveTo(X[a], Y[a]); path.lineTo(X[c], Y[c]);
    }
    for (let p = 0; p < n; p++) if (Y[p] > -2 && Y[p] < h + 2) dots[lvl[p] >> 2].rect(X[p] - S[p] / 2, Y[p] - S[p] / 2, S[p], S[p]);
    P.gain.forEach((g, i) => { ctx.globalAlpha = Math.min(1, P.link * g); ctx.stroke(links[i]); ctx.globalAlpha = Math.min(1, P.dot * g); ctx.fill(dots[i]); });
    if (orange) { // the one stale write: the link snaps in two and fades
      const a = la[orange.e], b = lb[orange.e], k = (performance.now() - orange.t) / P.orangeMs;
      const ax = X[a], ay = Y[a], bx = X[b], by = Y[b], g = 0.32 - 0.12 * k;
      ctx.globalAlpha = Math.max(0, 1 - k * k); ctx.strokeStyle = accent; ctx.lineWidth = 1.5; ctx.beginPath();
      ctx.moveTo(ax, ay); ctx.lineTo(ax + (bx - ax) * g, ay + (by - ay) * g);
      ctx.moveTo(bx, by); ctx.lineTo(bx + (ax - bx) * g, by + (ay - by) * g);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // one frame on GSAP's ticker (after Lenis has scrolled): recycle rows, step the water, draw; stop once nothing moves
  function frame() {
    const now = performance.now(), nJ = Math.floor(scrollY / sp) - P.spare;
    if (nJ !== J0) recycle(nJ);
    const live = !reduce.matches && step(now);
    draw();
    if (!(live || now < until) || !seen || document.hidden) { gsap.ticker.remove(frame); on = false; }
  }
  function kick() { if (!on && seen && !document.hidden) { on = true; gsap.ticker.add(frame); } }
  function still() { ripples = []; orange = null; dx.fill(0); dy.fill(0); vx.fill(0); vy.fill(0); broken.fill(0); kick(); }
  function ambient() {
    clearTimeout(timer);
    timer = setTimeout(() => { if (seen && !document.hidden && !reduce.matches) ripple(Math.random() * w, scrollY + Math.random() * h, P.amp * 0.7); ambient(); }, P.ambient[0] + Math.random() * (P.ambient[1] - P.ambient[0]));
  }

  colours(); measure(); build(); kick();
  if (!reduce.matches) setTimeout(() => ripple(w * 0.3, scrollY + h * 0.45, P.amp), 350); // the entrance: one ring from behind the headline
  ambient();

  let size = `${w}x${h}`, mt = 0;
  new ResizeObserver(() => { const r = canvas.getBoundingClientRect(); if (`${r.width}x${r.height}` === size) return; size = `${r.width}x${r.height}`; measure(); build(); kick(); }).observe(canvas);
  // content that loads or reflows moves the text rects: re-measure once it settles
  new ResizeObserver(() => { clearTimeout(mt); mt = setTimeout(() => { measure(); layout(); kick(); }, 200); }).observe(document.body);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; kick(); }).observe(canvas); // hidden in the Agent view
  addEventListener('scroll', () => { until = performance.now() + 600; kick(); }, { passive: true }); // 600ms: the glass panes' scrub settles after the scroll
  document.addEventListener('visibilitychange', kick);
  document.addEventListener('baid:theme', () => { colours(); kick(); });
  reduce.addEventListener('change', () => (reduce.matches ? still() : kick()));
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' || reduce.matches) return;
    const x = e.clientX, y = e.clientY + scrollY, now = performance.now();
    if (now - last.t < 320 || Math.hypot(x - last.x, y - last.y) < 120) return; // a ring every 120px of travel at most, three a second
    last = { x, y, t: now }; ripple(x, y, P.amp * 0.6);
  }, { passive: true });
  addEventListener('pointerdown', (e) => { if (!reduce.matches) ripple(e.clientX, e.clientY + scrollY, P.amp); }, { passive: true });
}

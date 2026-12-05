// The hero film, browser side (loaded by tools/hero-scene.mjs into headless Chrome; never shipped to the site).
// The Guard story in five beats, one idea each, captioned bottom-left:
//   1 A and B read v41 · 2 B writes v42 · 3 A writes from its old copy (the orange packet) ·
//   4 Guard stands up between A and the record, the stale write hits it and is pushed back ·
//   5 A re-reads, writes v43, nothing is lost · then everything eases back to the first frame.
// Canvas 2D with a small perspective camera (1 world unit = 1 px at z = 0), so the type is real Geist text, crisp at any
// size. Glass is faked the way a compositor does it: each pane blurs a snapshot of everything drawn behind it, adds a
// milky tint lit from the upper right and a specular top/right edge. Depth of field: older versions blur with depth.
// Every value is a function of t in [0, 1], so frame(1) draws the same image as frame(0) (checked by the caller).

const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const prog = (a, b, x) => clamp((x - a) / (b - a));
const smooth = (a, b, x) => { const t = prog(a, b, x); return t * t * t * (t * (t * 6 - 15) + 10); };
const inOut = (a, b, x) => { const t = prog(a, b, x); return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2; };
const out = (a, b, x) => 1 - (1 - prog(a, b, x)) ** 5; // quint out, close to the site's --ease-out
const win = (x, a, b, fi = 0.3, fo = 0.3) => smooth(a, a + fi, x) * (1 - smooth(b - fo, b, x));
const flash = (x, at, tau) => (x < at || x > at + 6 * tau ? 0 : Math.exp(-(x - at) / tau) * smooth(at, at + 0.06, x));
const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (p, q, t) => p.map((v, i) => lerp(v, q[i], t));
const add = (p, q, k = 1) => p.map((v, i) => v + q[i] * k);
const sub = (p, q) => p.map((v, i) => v - q[i]);
const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
const norm = (p) => { const l = Math.hypot(...p); return p.map((v) => v / l); };
const rng = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };

// The story, in seconds. Captions: [in, out, text]; one at a time.
const S = {
  readA: [0.35, 1.2], readB: [0.42, 1.27], ghostIn: [1.1, 1.6],
  bWrite: [2.25, 3.05], v42: [3.0, 3.85],
  stale: [4.45, 6.45], guardIn: [5.45, 6.15], bounce: [6.45, 7.35], staleOut: [7.1, 7.75],
  reread: [8.1, 8.75], flip: [8.72, 9.05], aWrite: [9.15, 9.95], v43: [9.9, 10.75],
  guardOut: [10.85, 11.45], ghostOut: [11.1, 11.6], unwind43: [11.05, 11.35], unwind42: [11.25, 11.55], home: [11.45, 11.97], // reset: v43 and v42 wipe back out, then v41 steps forward
  caps: [[0.25, 1.95, 'A and B read v41'], [2.2, 3.95, 'B writes v42'], [4.2, 5.95, 'A writes from an old copy'],
    [6.2, 7.95, 'Guard · saw v41, latest v42 → refused'], [8.2, 11.1, 'A re-reads, writes v43 · nothing lost']],
};

let P, W, H, cv, g, fz, fzg, ly, lyg, mesh, motes, cam, T;

window.setup = async (params, fonts) => {
  P = params; W = P.w; H = P.h;
  for (const [family, b64] of Object.entries(fonts)) document.fonts.add(await new FontFace(family, Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))).load());
  cv = document.querySelector('canvas'); g = cv.getContext('2d');
  [fz, fzg] = mk(W / P.frost[0], H / P.frost[0]); [ly, lyg] = mk(W, H);
  const rand = rng(P.seed), q = P.mesh.gap;
  mesh = []; // the back wall: the site's ripple mesh, a jittered grid far behind the scene
  for (let j = -P.mesh.rows; j <= P.mesh.rows; j++) for (let i = -P.mesh.cols; i <= P.mesh.cols; i++) mesh.push([i * q + (rand() - 0.5) * q * 0.45, j * q + (rand() - 0.5) * q * 0.45, 0.4 + rand() * 0.6]);
  motes = Array.from({ length: P.motes }, () => [(rand() - 0.5) * 1700, (rand() - 0.5) * 2000, -1400 + rand() * 2500, rand() * TAU, rand() * TAU, 0.35 + rand() * 0.65]);
};

// ---- camera: a slow ellipse over the loop, always looking at the same point ----
function setCam(t) {
  const w = TAU * t, pos = [P.drift[0] * Math.sin(w), P.drift[1] * (1 - Math.cos(w)) / 2, P.dist];
  const f = norm(sub([0, P.lookY, 0], pos)), r = norm(cross(f, [0, 1, 0]));
  cam = { pos, f, r, u: cross(r, f) };
}
const proj = (p) => { const d = sub(p, cam.pos), s = (P.zoom * P.dist) / dot(d, cam.f); return [W / 2 + dot(d, cam.r) * s, H / 2 - dot(d, cam.u) * s, s]; };

// ---- scene anchors (world) ----
const slotPos = (k) => (k >= 0 ? add(P.slot0, P.step, k) : add(P.slot0, P.enter, -k)); // k < 0: still arriving from the front
const aEnd = () => [P.a[0] + P.node / 2, P.a[1], P.a[2]];
const rA = () => [P.slot0[0] - P.card[0] / 2, P.a[1], P.slot0[2]];
const bEnd = () => [P.b[0], P.b[1] + P.node / 2, P.b[2]];
const rB = () => [P.b[0], P.slot0[1] - P.card[1] / 2, P.slot0[2]];
const pathA = (u) => lerp3(aEnd(), rA(), u), pathB = (u) => lerp3(bEnd(), rB(), u);

// ---- drawing helpers ----
function frost() { // a blurred copy of everything drawn so far, at low resolution (it is blurred anyway)
  fzg.filter = `blur(${P.frost[1]}px)`; fzg.clearRect(0, 0, fz.width, fz.height); fzg.drawImage(cv, 0, 0, fz.width, fz.height); fzg.filter = 'none'; return fz;
}
function inLayer(blur, alpha, fn) { // draw fn into a layer, then composite it blurred (depth of field) and faded
  if (alpha <= 0.002) return;
  if (blur < 0.25 && alpha >= 0.999) return fn(g);
  lyg.clearRect(0, 0, W, H); fn(lyg);
  g.save(); g.globalAlpha = alpha; if (blur >= 0.25) g.filter = `blur(${blur}px)`; g.drawImage(ly, 0, 0); g.restore();
}
const tracePoly = (c, poly) => { c.beginPath(); poly.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); };
const rectPoly = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];

// A pane of frosted glass: contact shadow, the blurred backdrop, a milky tint lit from the upper right, edges.
// poly: corners in screen space, top-left, top-right, bottom-right, bottom-left.
function glass(c, poly, s, o = {}) {
  const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  if (!o.flat) { c.save(); c.filter = `blur(${22 * s}px)`; c.fillStyle = `rgba(0,0,0,${P.shadow})`; c.translate(6 * s, 22 * s); tracePoly(c, poly); c.fill(); c.restore(); }
  c.save(); tracePoly(c, poly); c.clip();
  c.drawImage(frost(), 0, 0, W, H);
  const gr = c.createLinearGradient(x1, y0, x0, y1);
  gr.addColorStop(0, rgba(P.bone, P.tint[0] + (o.lift || 0))); gr.addColorStop(0.6, rgba(P.bone, P.tint[1] + (o.lift || 0) * 0.5)); gr.addColorStop(1, rgba(P.bone, P.tint[2]));
  c.fillStyle = gr; c.fillRect(x0, y0, x1 - x0, y1 - y0);
  const [tl0, tr0] = poly; c.strokeStyle = rgba(P.bone, 0.08); c.lineWidth = Math.max(1, 1.2 * s); c.beginPath(); c.moveTo(tl0[0], tl0[1] + 3 * s); c.lineTo(tr0[0], tr0[1] + 3 * s); c.stroke();
  c.restore();
  c.save(); c.lineWidth = Math.max(1, 1.4 * s);
  if (o.dash) c.setLineDash(o.dash.map((d) => d * s));
  tracePoly(c, poly); c.strokeStyle = rgba(P.bone, P.edge + (o.edge || 0)); c.stroke(); c.setLineDash([]);
  const [tl, tr, br] = poly, spec = P.spec + (o.edge || 0);
  const top = c.createLinearGradient(tl[0], tl[1], tr[0], tr[1]); top.addColorStop(0, rgba(P.bone, 0.06)); top.addColorStop(1, rgba(P.bone, spec));
  c.strokeStyle = top; c.beginPath(); c.moveTo(...tl); c.lineTo(...tr); c.stroke();
  const right = c.createLinearGradient(tr[0], tr[1], br[0], br[1]); right.addColorStop(0, rgba(P.bone, spec * 0.8)); right.addColorStop(1, rgba(P.bone, 0.04));
  c.strokeStyle = right; c.beginPath(); c.moveTo(...tr); c.lineTo(...br); c.stroke();
  c.restore();
}
function text(c, str, x, y, size, color, align = 'left', family = 'GM', base = 'alphabetic') {
  c.font = `${size}px ${family}`; c.textAlign = align; c.textBaseline = base; c.fillStyle = color; c.fillText(str, x, y);
}
function glow(c, x, y, r, color, a) {
  if (a <= 0.001) return;
  const gr = c.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, rgba(color, a)); gr.addColorStop(0.4, rgba(color, a * 0.35)); gr.addColorStop(1, rgba(color, 0));
  c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = gr; c.fillRect(x - r, y - r, 2 * r, 2 * r); c.restore();
}

// ---- the parts ----
function background() {
  g.fillStyle = P.ink; g.fillRect(0, 0, W, H);
  const [kx, ky, kr, ka] = P.key, k = g.createRadialGradient(W * kx, H * ky, 0, W * kx, H * ky, H * kr);
  k.addColorStop(0, rgba(P.bone, ka)); k.addColorStop(0.45, rgba(P.bone, ka * 0.3)); k.addColorStop(1, rgba(P.bone, 0));
  g.fillStyle = k; g.fillRect(0, 0, W, H);
  // the back wall mesh, on the layer, then composited out of focus
  const n = 2 * P.mesh.cols + 1, pts = mesh.map(([x, y]) => proj([x, y, P.mesh.z]));
  lyg.clearRect(0, 0, W, H); lyg.lineWidth = 1; lyg.strokeStyle = rgba(P.bone, P.mesh.line); lyg.beginPath();
  pts.forEach(([x, y], i) => {
    if ((i % n) < n - 1) { lyg.moveTo(x, y); lyg.lineTo(...pts[i + 1]); }
    if (i + n < pts.length) { lyg.moveTo(x, y); lyg.lineTo(...pts[i + n]); }
  });
  lyg.stroke();
  pts.forEach(([x, y, s], i) => { lyg.fillStyle = rgba(P.bone, P.mesh.dot * mesh[i][2]); lyg.fillRect(x - 1.3 * s, y - 1.3 * s, 2.6 * s, 2.6 * s); });
  // the wall fades out toward the bottom, where the caption sits
  lyg.save(); lyg.globalCompositeOperation = 'destination-in';
  const m = lyg.createLinearGradient(0, 0, 0, H); m.addColorStop(0, 'rgba(0,0,0,.55)'); m.addColorStop(0.45, 'rgba(0,0,0,1)'); m.addColorStop(0.78, 'rgba(0,0,0,.35)'); m.addColorStop(1, 'rgba(0,0,0,0)');
  lyg.fillStyle = m; lyg.fillRect(0, 0, W, H); lyg.restore();
  g.save(); g.filter = `blur(${P.mesh.blur}px)`; g.drawImage(ly, 0, 0); g.restore();
}
function drawMotes(front) {
  const w = TAU * (T / P.secs);
  for (const [x, y, z, a, b, k] of motes) {
    if ((z > 300) !== front) continue;
    const [sx, sy, s] = proj([x + 26 * Math.sin(w + a), y + 18 * Math.sin(w + b), z + 30 * Math.cos(w + a)]);
    const r = (1.6 + Math.abs(z) * P.moteDefocus) * s;
    glow(g, sx, sy, r, P.bone, P.moteGain * k * Math.min(1, 9 / (r * r)) * (front ? 0.5 : 1));
  }
}
function wire(p0, p1) {
  const [x0, y0] = proj(p0), [x1, y1] = proj(p1);
  g.save(); g.strokeStyle = rgba(P.bone, P.wire); g.lineWidth = 1.6; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
  g.fillStyle = rgba(P.bone, 0.55); for (const [x, y] of [[x0, y0], [x1, y1]]) g.fillRect(x - 3, y - 3, 6, 6);
  g.restore();
}
function pulse(path, u, dir, a) { // a soft light travelling along a wire; dir: +1 toward the record, -1 toward the agent
  if (a <= 0.001) return;
  const [x, y] = proj(path(u)), [tx, ty] = proj(path(clamp(u - dir * 0.22)));
  const gr = g.createLinearGradient(tx, ty, x, y); gr.addColorStop(0, rgba(P.bone, 0)); gr.addColorStop(1, rgba(P.bone, 0.95 * a));
  g.save(); g.strokeStyle = gr; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(tx, ty); g.lineTo(x, y); g.stroke(); g.restore();
  glow(g, x, y, 46, P.bone, 0.55 * a); glow(g, x, y, 9, P.bone, 0.9 * a);
}

// One version of the record. A new version wipes in from where its write enters (from: 'bottom' or 'left'), with a
// bright leading edge, so a half-built card is never see-through; the reset wipes it back out the same way.
function recordCard(v, slot, reveal, from, lift) {
  if (reveal <= 0.001) return;
  const [sx, sy, s] = proj(slotPos(slot)), [cw, ch] = P.card, w = cw * s, h = ch * s, x = sx - w / 2, y = sy - h / 2;
  const dim = slot <= 1 ? lerp(1, P.dim[0], clamp(slot)) : lerp(P.dim[0], P.dim[1], clamp(slot - 1));
  const edge = from === 'left' ? x + w * reveal : y + h * (1 - reveal);
  inLayer(Math.max(0, slot) * P.dof, 1, (c) => {
    c.save();
    if (reveal < 1) { c.beginPath(); if (from === 'left') c.rect(0, 0, edge, H); else c.rect(0, edge, W, H); c.clip(); }
    glass(c, rectPoly(x, y, w, h), s, { lift: lift * 0.08, edge: lift * 0.4 });
    c.save(); c.translate(x, y); c.scale(s, s);
    text(c, 'customer:acme', 30, 56, 28, P.muted);
    text(c, v.ver, cw - 30, 57, 34, P.bone, 'right', 'GMM');
    c.fillStyle = rgba(P.bone, 0.14); c.fillRect(30, 84, cw - 60, 1.5);
    text(c, 'plan:', 30, 172, 44, P.muted);
    c.font = '44px GM'; text(c, v.plan, 30 + c.measureText('plan: ').width, 172, 44, P.bone);
    c.restore();
    if (dim < 1) { tracePoly(c, rectPoly(x - 2, y - 2, w + 4, h + 4)); c.fillStyle = rgba(P.ink, 1 - dim); c.fill(); }
    c.restore();
    if (reveal < 1) { c.fillStyle = rgba(P.bone, 0.75 * Math.sin(Math.PI * reveal)); if (from === 'left') c.fillRect(edge - 1, y, 2, h); else c.fillRect(x, edge - 1, w, 2); }
  });
  if (lift > 0.01) glow(g, from === 'left' ? x : sx, from === 'left' ? sy : y + h, 170 * s, P.bone, 0.16 * lift);
}
function nodeBox(p, letter, lit, labelLeft) {
  const [x, y, s] = proj(p), h = (P.node * s) / 2;
  glow(g, x, y, 150 * s, P.bone, 0.16 * lit);
  glass(g, rectPoly(x - h, y - h, 2 * h, 2 * h), s, { lift: 0.07 * lit, edge: 0.45 * lit });
  text(g, letter, x, y + 2 * s, 60 * s, P.bone, 'center', 'GS', 'middle');
  if (labelLeft) text(g, 'agent', x - h - 16 * s, y + 8 * s, 22 * s, P.muted, 'right');
  else text(g, 'agent', x - h, y - h - 14 * s, 22 * s, P.muted, 'left');
}
function ghostCard(alpha, at, lit) { // A's own copy of the record: the version it last read or wrote (at: 0 = v41, 1 = v42, 2 = v43)
  if (alpha <= 0.002) return;
  const [x, y, s] = proj(P.ghost), [cw, ch] = P.ghostSize, w = cw * s, h = ch * s, x0 = x - w / 2, y0 = y - h / 2;
  inLayer(0, alpha, (c) => {
    glass(c, rectPoly(x0, y0, w, h), s, { dash: [7, 6], lift: 0.05 * lit, edge: 0.4 * lit, flat: true });
    c.save(); tracePoly(c, rectPoly(x0, y0, w, h)); c.clip(); c.translate(x0, y0); c.scale(s, s);
    text(c, 'copy', 22, ch / 2 + 9, 24, P.muted);
    ['v41', 'v42', 'v43'].forEach((str, i) => { // the number rolls up like a counter
      const k = clamp(1 - Math.abs(at - i)); if (k <= 0.001) return;
      c.globalAlpha = k; text(c, str, cw - 22, ch / 2 + 13 + (i - at) * 18, 38, P.bone, 'right', 'GMM');
    });
    c.restore();
  });
}
function packet(pos, color, label, a, k = 1, labelAt = 'above', la = 1) {
  if (a <= 0.002) return;
  const [x, y, s] = proj(pos), z = 11 * s * k;
  glow(g, x, y, 70 * s * k, color, 0.3 * a);
  g.save(); g.globalAlpha = a;
  g.fillStyle = color; g.fillRect(x - z, y - z, 2 * z, 2 * z);
  g.globalAlpha = a * la;
  if (labelAt === 'above') text(g, label, x + z, y - 24 * s, 30 * s, color, 'right', 'GMM');
  else text(g, label, x - 30 * s, y + 10 * s, 30 * s, color, 'right', 'GMM');
  g.restore();
}

// Guard: a thin upright pane of glass across A's wire, with the site's mesh etched in it. Writes ripple it.
function guardPane(alpha, hits) {
  if (alpha <= 0.002) return;
  const { u, yaw, w: gw, h: gh } = P.guard, c0 = pathA(u), hx = [Math.cos((yaw * Math.PI) / 180), 0, Math.sin((yaw * Math.PI) / 180)];
  const at = (pu, pv) => add(add(c0, hx, pu), [0, 1, 0], pv);
  const poly = [at(-gw / 2, gh / 2), at(gw / 2, gh / 2), at(gw / 2, -gh / 2), at(-gw / 2, -gh / 2)].map((p) => proj(p).slice(0, 2));
  const s = proj(c0)[2];
  const wave = (d) => { let disp = 0, lit = 0; for (const e of hits) { const age = T - e.at; if (age < 0 || age > 2) continue;
    const r = age * P.guard.speed, k = Math.exp(-(((d - r) / 26) ** 2)) * Math.exp(-age / 0.55) * e.amp; disp += k * 14; lit += k; } return [disp, lit]; };
  const lift = hits.reduce((m, e) => m + flash(T, e.at, 0.25) * e.amp, 0);
  inLayer(0, alpha, (c) => {
    glass(c, poly, s, { lift: 0.06 * lift, edge: 0.3 * lift });
    c.save(); tracePoly(c, poly); c.clip();
    // the etched mesh: dots joined by hairlines, pushed outward by each ripple
    const step = P.guard.mesh, cols = Math.floor(gw / 2 / step), rows = Math.floor(gh / 2 / step), grid = [];
    for (let j = -rows; j <= rows; j++) for (let i = -cols; i <= cols; i++) {
      const pu = i * step, pv = j * step, d = Math.hypot(pu, pv), [disp, lit] = wave(d), f = d ? (d + disp) / d : 1;
      grid.push([...proj(at(pu * f, pv * f)).slice(0, 2), lit]);
    }
    const n = 2 * cols + 1;
    c.lineWidth = 1; c.strokeStyle = rgba(P.bone, 0.07); c.beginPath();
    grid.forEach(([x, y], i) => { if (i % n < n - 1) { c.moveTo(x, y); c.lineTo(...grid[i + 1].slice(0, 2)); } if (i + n < grid.length) { c.moveTo(x, y); c.lineTo(...grid[i + n].slice(0, 2)); } });
    c.stroke();
    for (const [x, y, lit] of grid) { const r = (1.3 + 2.2 * lit) * s; c.fillStyle = rgba(P.bone, Math.min(0.9, 0.2 + 0.7 * lit)); c.fillRect(x - r, y - r, 2 * r, 2 * r); }
    // the rings: the stale hit glints orange for a moment, then turns bone
    for (const e of hits) {
      const age = T - e.at; if (age < 0 || age > 1.6) continue;
      const r = age * P.guard.speed, a = Math.exp(-age / 0.45) * e.amp, ring = [];
      for (let i = 0; i <= 64; i++) ring.push(proj(at(r * Math.cos((i / 64) * TAU), r * Math.sin((i / 64) * TAU))).slice(0, 2));
      c.lineWidth = 3.2 * s;
      const orange = e.orange ? 1 - smooth(e.at + 0.1, e.at + 0.45, T) : 0;
      for (const [col, k] of [[P.orange, orange], [P.bone, 1 - orange]]) {
        if (k <= 0.001) continue; c.strokeStyle = rgba(col, 0.85 * a * k); c.beginPath(); ring.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke();
      }
    }
    c.restore();
    const [lx, ly0] = proj(at(0, gh / 2));
    text(c, 'Guard', lx, ly0 - 20 * s, 30 * s, P.bone, 'center', 'GMM');
  });
}
function captions() {
  S.caps.forEach(([a, b, str], i) => {
    const k = win(T, a, b, 0.35, 0.28); if (k <= 0.002) return;
    const y = H - P.cap.y + (1 - out(a, a + 0.6, T)) * 12;
    g.save(); g.globalAlpha = k; g.font = `${P.cap.size}px GM`;
    text(g, `0${i + 1}`, P.cap.x, y, P.cap.size, P.muted);
    text(g, str, P.cap.x + g.measureText('00  ').width, y, P.cap.size, P.bone);
    g.restore();
  });
}

// ---- one frame ----
// time where a monotonic tween f(T) on [a, b] crosses value v (so ripples fire exactly when a packet meets the pane)
const crossing = (f, a, b, v) => { let lo = a, hi = b; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if ((f(m) - v) * (f(a) - v) > 0) lo = m; else hi = m; } return (lo + hi) / 2; };

window.frame = (t) => {
  T = t * P.secs; setCam(t);
  const uG = P.guard.u, uStop = uG - P.guard.gap;
  const reread = (x) => 1 - inOut(...S.reread, x), aWrite = (x) => inOut(...S.aWrite, x);
  const hits = [
    { at: S.stale[1], amp: 1, orange: true },
    { at: crossing(reread, ...S.reread, uG), amp: 0.35 },
    { at: crossing(aWrite, ...S.aWrite, uG), amp: 0.45 },
  ];

  background();
  drawMotes(false);
  wire(aEnd(), rA()); wire(bEnd(), rB());
  pulse(pathA, 1 - inOut(...S.readA, T), -1, win(T, S.readA[0] - 0.1, S.readA[1] + 0.12, 0.12, 0.2));
  pulse(pathB, 1 - inOut(...S.readB, T), -1, win(T, S.readB[0] - 0.1, S.readB[1] + 0.12, 0.12, 0.2));
  pulse(pathA, reread(T), -1, win(T, S.reread[0] - 0.1, S.reread[1] + 0.12, 0.12, 0.2));

  // the record: a stack of versions, newest in front; older ones step back, up and dim
  const home = inOut(...S.home, T), a42 = out(...S.v42, T), a43 = out(...S.v43, T);
  const step42 = inOut(S.v42[0], S.v42[0] + 0.7, T), step43 = inOut(S.v43[0], S.v43[0] + 0.7, T);
  const land = (at) => flash(T, at, 0.35);
  const cards = [
    { v: { ver: 'v41', plan: 'basic' }, slot: step42 + step43 - 2 * home, reveal: 1, from: 'bottom', lift: 0 },
    { v: { ver: 'v42', plan: 'pro' }, slot: -0.3 * (1 - a42) + step43, reveal: inOut(S.v42[0], S.v42[0] + 0.45, T) * (1 - inOut(...S.unwind42, T)), from: 'bottom', lift: land(S.v42[0]) },
    { v: { ver: 'v43', plan: 'pro' }, slot: -0.3 * (1 - a43), reveal: inOut(S.v43[0], S.v43[0] + 0.45, T) * (1 - inOut(...S.unwind43, T)), from: 'left', lift: land(S.v43[0]) },
  ];
  for (const c of cards.sort((p, q) => q.slot - p.slot)) recordCard(c.v, c.slot, c.reveal, c.from, c.lift);

  guardPane(smooth(...S.guardIn, T) * (1 - smooth(...S.guardOut, T)), hits);

  const ghostA = smooth(...S.ghostIn, T) * (1 - smooth(...S.ghostOut, T));
  ghostCard(ghostA, smooth(...S.flip, T) + smooth(S.v43[0] + 0.1, S.v43[0] + 0.4, T), flash(T, S.ghostIn[0], 0.4) + flash(T, 4.2, 0.6) + flash(T, S.flip[0], 0.4) + flash(T, S.v43[0] + 0.1, 0.4));
  nodeBox(P.a, 'A', flash(T, S.readA[1], 0.3) + flash(T, S.stale[0], 0.3) + flash(T, S.reread[1], 0.3) + flash(T, S.aWrite[0], 0.3));
  nodeBox(P.b, 'B', flash(T, S.readB[1], 0.3) + flash(T, S.bWrite[0], 0.3), true);

  // packets: B's write, A's stale write (the one orange thing), A's write after re-reading
  packet(pathB(inOut(...S.bWrite, T)), P.bone, 'plan: pro', win(T, S.bWrite[0] - 0.1, S.bWrite[1] + 0.08, 0.15, 0.15), 1, 'left');
  const go = prog(...S.stale, T), uS = T < S.stale[1] ? uStop * (0.5 * go * go + 0.5 * go * go * (3 - 2 * go)) : uStop - P.guard.back * out(...S.bounce, T);
  const clear = (u) => smooth(0.16, 0.34, u); // a label shows once its chip has left A's box
  packet(pathA(uS), P.orange, 'from v41', win(T, S.stale[0] - 0.1, S.staleOut[1], 0.15, S.staleOut[1] - S.staleOut[0]), 1 - 0.5 * smooth(...S.staleOut, T), 'above', T < S.stale[1] ? clear(uS) : 1);
  packet(pathA(aWrite(T)), P.bone, 'from v42', win(T, S.aWrite[0] - 0.1, S.aWrite[1] + 0.08, 0.15, 0.15), 1, 'above', clear(aWrite(T)));

  drawMotes(true);
  const v = g.createRadialGradient(W / 2, H * 0.45, H * 0.3, W / 2, H * 0.5, H * 0.8);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(0,0,0,${P.vignette})`); g.fillStyle = v; g.fillRect(0, 0, W, H);
  text(g, 'example', P.cap.x, P.cap.top, 24, P.muted);
  captions();
  return cv.toDataURL('image/png');
};

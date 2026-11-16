// BAiD mark geometry, traced from brand/logo-echo-warm-square.png (1024 x 1024 space).
// Two strokes; stroke B is stroke A rotated 180 degrees about the centre.
// Each stroke is a centreline of straight runs on a 30 degree isometric grid, with
// corner fillets equal to the stroke half-width (so inner corners are sharp), round caps.
export const LOGO = {
  size: 1024,
  r: 37.6,               // stroke half-width
  centre: [511.4, 475.6],    // rotation centre of the two strokes (echo layers hang below)
  echoStep: 36,          // screen offset between echo layers
  a: { start: [459, 231.1], lengths: [142.75, 152.4, 273.4, 168] },
};
const rad = (d) => (d * Math.PI) / 180;
const dir = (d) => [Math.cos(rad(d)), Math.sin(rad(d))];

export function strokeVertices(g = LOGO) {
  const [d1, d2, d3] = [dir(150), dir(30), dir(-30)];
  const d0 = dir(30); // V1 -> V0
  const V1 = g.a.start, L = g.a.lengths;
  const V0 = [V1[0] + d0[0] * L[0], V1[1] + d0[1] * L[0]];
  const V2 = [V1[0] + d1[0] * L[1], V1[1] + d1[1] * L[1]];
  const V3 = [V2[0] + d2[0] * L[2], V2[1] + d2[1] * L[2]];
  const V4 = [V3[0] + d3[0] * L[3], V3[1] + d3[1] * L[3]];
  const A = [V0, V1, V2, V3, V4];
  const B = A.map(([x, y]) => [2 * g.centre[0] - x, 2 * g.centre[1] - y]);
  return [A, B];
}

// Centreline as primitives: {type:'line',a,b} and {type:'arc',c,r,a0,a1,from,to,sweep}
export function centreline(V, R) {
  const out = []; let cur = V[0];
  for (let i = 1; i < V.length - 1; i++) {
    const p = V[i], a = V[i - 1], b = V[i + 1];
    const u = norm([a[0] - p[0], a[1] - p[1]]), v = norm([b[0] - p[0], b[1] - p[1]]);
    const phi = Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1])));
    const t = R / Math.tan(phi / 2);
    const from = [p[0] + u[0] * t, p[1] + u[1] * t], to = [p[0] + v[0] * t, p[1] + v[1] * t];
    const bis = norm([u[0] + v[0], u[1] + v[1]]), h = R / Math.sin(phi / 2);
    const c = [p[0] + bis[0] * h, p[1] + bis[1] * h];
    const cross = u[0] * v[1] - u[1] * v[0]; // turn direction
    out.push({ type: 'line', a: cur, b: from });
    out.push({ type: 'arc', c, r: R, from, to, sweep: cross < 0 ? 1 : 0 });
    cur = to;
  }
  out.push({ type: 'line', a: cur, b: V[V.length - 1] });
  return out;
}
const norm = ([x, y]) => { const l = Math.hypot(x, y); return [x / l, y / l]; };

// Dense polyline of the centreline, with cumulative arc length (for 3D + distance fields).
export function samplePath(prims, step = 2) {
  const pts = [];
  for (const p of prims) {
    if (p.type === 'line') { pts.push(p.a, p.b); continue; }
    let a0 = Math.atan2(p.from[1] - p.c[1], p.from[0] - p.c[0]);
    let a1 = Math.atan2(p.to[1] - p.c[1], p.to[0] - p.c[0]);
    if (p.sweep === 1 && a1 < a0) a1 += Math.PI * 2;
    if (p.sweep === 0 && a1 > a0) a1 -= Math.PI * 2;
    const n = Math.max(2, Math.ceil((Math.abs(a1 - a0) * p.r) / step));
    for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; pts.push([p.c[0] + Math.cos(a) * p.r, p.c[1] + Math.sin(a) * p.r]); }
  }
  const clean = pts.filter((q, i) => i === 0 || Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1]) > 1e-6);
  return clean;
}

export function svgPath(prims) {
  const f = (n) => +n.toFixed(2);
  let d = `M${f(prims[0].a[0])} ${f(prims[0].a[1])}`;
  for (const p of prims) {
    if (p.type === 'line') d += `L${f(p.b[0])} ${f(p.b[1])}`;
    else d += `A${p.r} ${p.r} 0 0 ${p.sweep} ${f(p.to[0])} ${f(p.to[1])}`;
  }
  return d;
}

export function logoPaths(g = LOGO) {
  return strokeVertices(g).map((V) => svgPath(centreline(V, g.r)));
}

// Centreline samples with unit tangents (exact on arcs), for outlines and 3D.
export function sampleWithTangents(prims, step = 3) {
  const out = [];
  for (const s of prims) {
    if (s.type === 'line') {
      const d = [s.b[0] - s.a[0], s.b[1] - s.a[1]], l = Math.hypot(d[0], d[1]);
      if (l < 1e-6) continue;
      const t = [d[0] / l, d[1] / l];
      out.push({ p: s.a, t }, { p: s.b, t });
    } else {
      const a0 = Math.atan2(s.from[1] - s.c[1], s.from[0] - s.c[0]);
      let a1 = Math.atan2(s.to[1] - s.c[1], s.to[0] - s.c[0]);
      if (s.sweep === 1 && a1 < a0) a1 += Math.PI * 2;
      if (s.sweep === 0 && a1 > a0) a1 -= Math.PI * 2;
      const sg = a1 > a0 ? 1 : -1, n = Math.max(3, Math.ceil((Math.abs(a1 - a0) * s.r) / step));
      for (let i = 0; i <= n; i++) {
        const a = a0 + ((a1 - a0) * i) / n;
        out.push({ p: [s.c[0] + Math.cos(a) * s.r, s.c[1] + Math.sin(a) * s.r], t: [-Math.sin(a) * sg, Math.cos(a) * sg] });
      }
    }
  }
  return out;
}

// Closed outline of the stroke (centreline offset by r on both sides, round caps).
export function outlinePoints(prims, r, capSeg = 14, step = 3) {
  const s = sampleWithTangents(prims, step), L = [], R = [];
  for (const { p, t } of s) { const n = [-t[1], t[0]]; L.push([p[0] + n[0] * r, p[1] + n[1] * r]); R.push([p[0] - n[0] * r, p[1] - n[1] * r]); }
  const cap = ({ p, t }, sign) => { const n = [-t[1], t[0]], o = [];
    for (let i = 1; i < capSeg; i++) { const f = (Math.PI * i) / capSeg, c = Math.cos(f) * sign, q = Math.sin(f) * sign; o.push([p[0] + r * (n[0] * c + t[0] * q), p[1] + r * (n[1] * c + t[1] * q)]); }
    return o; };
  const pts = [...L, ...cap(s[s.length - 1], 1), ...R.reverse(), ...cap(s[0], -1)];
  return pts.filter((q, i) => { const k = pts[(i + pts.length - 1) % pts.length]; return Math.hypot(q[0] - k[0], q[1] - k[1]) > 0.02; });
}

export function outlinePath(prims, r) {
  const pts = outlinePoints(prims, r, 10, 6);
  return 'M' + pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L') + 'Z';
}

// Arc-length parameter (0..1 across the stroke) of the centreline point nearest to (x, y).
export function makeLocator(prims) {
  const s = sampleWithTangents(prims, 4).map((q) => q.p), acc = [0];
  for (let i = 1; i < s.length; i++) acc.push(acc[i - 1] + Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]));
  const total = acc[acc.length - 1];
  return (x, y) => { let best = 1e9, u = 0;
    for (let i = 0; i < s.length - 1; i++) { const a = s[i], b = s[i + 1], vx = b[0] - a[0], vy = b[1] - a[1], l2 = vx * vx + vy * vy; if (l2 < 1e-9) continue;
      let t = ((x - a[0]) * vx + (y - a[1]) * vy) / l2; t = Math.max(0, Math.min(1, t));
      const d = Math.hypot(x - a[0] - t * vx, y - a[1] - t * vy); if (d < best) { best = d; u = (acc[i] + t * Math.sqrt(l2)) / total; } }
    return { u, d: best }; };
}

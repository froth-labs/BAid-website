// The BAiD mark as real geometry: three stacked slabs built from the traced centrelines.
// At rest it lines up with the flat logo. Echo layers slide along the stack axis from
// behind the mark (solid shadows) to ahead of it (outlines). Bundled with three.js by esbuild.
import { WebGLRenderer, Scene, OrthographicCamera, Group, Shape, Path, Vector2, ExtrudeGeometry, CircleGeometry, BufferGeometry, ShaderMaterial, Mesh, BufferAttribute, LinearSRGBColorSpace } from 'three';
import { LOGO, strokeVertices, centreline, outlinePoints, sampleWithTangents } from './logo-geometry.mjs';
import { layerEase, ECHO_STEP } from './assets/js/schedule.js';

const TILT = (28 * Math.PI) / 180;          // the stack leans back, so deeper layers sit lower on screen
const KY = 1 / Math.cos(TILT);              // pre-stretch so the tilted mark matches the flat logo
const GAP = ECHO_STEP / Math.sin(TILT);     // depth between layers that gives the logo's 36-unit echo step
const THICK = 13, RING = 5;

const VERT = `varying vec3 vN;
void main(){ vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FRAG = `precision highp float;
uniform vec3 uColor, uSide; varying vec3 vN;
void main(){ gl_FragColor = vec4(mix(uSide, uColor, smoothstep(0.3, 0.9, vN.z)), 1.0); }`;
// The comet: a pill of light that runs along the top face. aU is arc length (stroke A 0..0.5, B 0.5..1),
// aV is the position across the stroke (-1..1), used to round the head like the mark's own caps.
const LID_VERT = `attribute float aU, aV; varying float vU, vV;
void main(){ vU = aU; vV = aV; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const LID_FRAG = `precision highp float;
uniform vec3 uGlow; uniform float uPos, uAmt, uTail, uRound; varying float vU, vV;
void main(){
  float behind = uPos - vU - (1.0 - sqrt(max(0.0, 1.0 - vV * vV))) * uRound;
  float a = smoothstep(-0.004, 0.0, behind) * (1.0 - smoothstep(uTail * 0.3, uTail, behind));
  gl_FragColor = vec4(uGlow, a * uAmt);
}`;

const hex = (h) => { const n = parseInt(h.trim().replace('#', ''), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

export function createMark(canvas, opts = {}) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power', preserveDrawingBuffer: !!opts.preserve });
  renderer.outputColorSpace = LinearSRGBColorSpace; // brand colours are passed through untouched
  renderer.setClearColor(0x000000, 0);
  const scene = new Scene(), cam = new OrthographicCamera(-400, 400, 400, -400, 1, 8000), rig = new Group();
  cam.position.set(0, 0, 4000); scene.add(rig);

  const [cx, cy] = LOGO.centre;
  const local = ([x, y]) => new Vector2(x - cx, -(y - cy) * KY);
  const prims = strokeVertices().map((V) => centreline(V, LOGO.r));
  const shapes = (r, hole) => prims.map((p) => {
    const s = new Shape(outlinePoints(p, r, 16, 2.5).map(local));
    if (hole) s.holes.push(new Path(outlinePoints(p, hole, 16, 2.5).map(local)));
    return s;
  });
  const extrude = (sh, depth) => new ExtrudeGeometry(sh, { depth, bevelEnabled: false, steps: 1 });
  const material = () => new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { uColor: { value: [1, 1, 1] }, uSide: { value: [1, 1, 1] } } });

  // Lid: a strip along each centreline, so arc length interpolates cleanly along the stroke.
  let strokeLen = 1;
  function lid() {
    const pos = [], aU = [], aV = [], idx = [], r = LOGO.r - 0.4, CAP = 14;
    prims.forEach((p, si) => {
      const s = sampleWithTangents(p, 2.5), acc = [0];
      for (let i = 1; i < s.length; i++) acc.push(acc[i - 1] + Math.hypot(s[i].p[0] - s[i - 1].p[0], s[i].p[1] - s[i - 1].p[1]));
      const len = (strokeLen = acc[acc.length - 1]), U = (d) => (si + d / len) * 0.5;
      const put = (q, u, v) => { const l = local(q); pos.push(l.x, l.y, 0); aU.push(u); aV.push(v); return pos.length / 3 - 1; };
      let prev = null;
      s.forEach(({ p: c, t }, i) => {
        const n = [-t[1], t[0]], a = put([c[0] + n[0] * r, c[1] + n[1] * r], U(acc[i]), 1), b = put([c[0] - n[0] * r, c[1] - n[1] * r], U(acc[i]), -1);
        if (prev) idx.push(prev[0], prev[1], a, a, prev[1], b);
        prev = [a, b];
      });
      for (const [e, sign, d0] of [[s[s.length - 1], 1, len], [s[0], -1, 0]]) { // round caps
        const n = [-e.t[1], e.t[0]], mid = put(e.p, U(d0), 0); let last = null;
        for (let i = 0; i <= CAP; i++) {
          const f = (Math.PI * i) / CAP, cs = Math.cos(f), sn = Math.sin(f) * sign;
          const k = put([e.p[0] + r * (n[0] * cs + e.t[0] * sn), e.p[1] + r * (n[1] * cs + e.t[1] * sn)], U(d0 + sn * r), cs);
          if (last !== null) idx.push(mid, last, k);
          last = k;
        }
      }
    });
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('aU', new BufferAttribute(new Float32Array(aU), 1)); g.setAttribute('aV', new BufferAttribute(new Float32Array(aV), 1));
    g.setIndex(idx);
    return g;
  }

  const slabGeo = extrude(shapes(LOGO.r), THICK), ringGeo = extrude(shapes(LOGO.r - 0.5, LOGO.r - 0.5 - RING), 4), lidGeo = lid();
  const top = new Mesh(slabGeo, material()); top.position.z = -THICK;
  const glow = new Mesh(lidGeo, new ShaderMaterial({ vertexShader: LID_VERT, fragmentShader: LID_FRAG, transparent: true, depthWrite: false, side: 2,
    uniforms: { uGlow: { value: [1, 1, 1] }, uPos: { value: 0 }, uAmt: { value: 0 }, uTail: { value: 0.085 }, uRound: { value: (LOGO.r / strokeLen) * 0.5 } } }));
  glow.position.z = 0.6; glow.renderOrder = 3;
  const solids = [1, 2].map(() => new Mesh(slabGeo, material()));
  const rings = [1, 2].map(() => new Mesh(ringGeo, material()));
  rig.add(...solids, top, glow, ...rings);

  // Packets: small discs that travel between the echo layers and the mark while a lookup is in flight.
  const track = prims.flatMap((p) => sampleWithTangents(p, 6).map((q) => local(q.p)));
  const dotGeo = new CircleGeometry(11, 24);
  const packets = [0, 1, 2].map(() => { const m = new Mesh(dotGeo, material()); m.material.depthTest = false; m.renderOrder = 5; m.visible = false; rig.add(m); return m; });

  let C = {};
  function readColors() {
    const cs = getComputedStyle(document.documentElement), v = (n) => { const c = hex(cs.getPropertyValue(n) || '#9F978A'); return Number.isNaN(c[0]) ? [0.62, 0.59, 0.54] : c; };
    C = { bg: v('--bg'), mark: v('--mark'), e1: v('--echo-1'), e2: v('--echo-2'), accent: v('--accent'), wait: v('--wait') };
    const set = (m, col, shade) => { m.material.uniforms.uColor.value = col; m.material.uniforms.uSide.value = mix(col, C.bg, shade); };
    set(top, C.mark, 0.38); set(solids[0], C.e1, 0.38); set(solids[1], C.e2, 0.38);
  }
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setPixelRatio(Math.min(opts.dpr || window.devicePixelRatio || 1, 2)); renderer.setSize(w, h, false);
    const a = w / h, half = 430;
    if (a >= 1) { cam.top = half; cam.bottom = -half; cam.left = -half * a; cam.right = half * a; }
    else { cam.left = -half; cam.right = half; cam.top = half / a; cam.bottom = -half / a; }
    cam.updateProjectionMatrix();
  }

  // state: lead 0..1, pos 0..1 (comet along the mark), live 0..1 (agent thinking), ahead 0..1 (lookup in flight ahead)
  function render(s) {
    rig.rotation.set(-TILT + (s.tiltX || 0), s.tiltY || 0, 0);
    const u = glow.material.uniforms;
    u.uPos.value = s.pos; u.uAmt.value = s.done ? 0 : 1; u.uGlow.value = mix(C.wait, C.accent, s.live);
    const intro = s.intro == null ? 1 : s.intro;
    if (s.echo) layers(s.echo, s.top || { at: 0, fade: 0 }, intro);
    else [1, 2].forEach((k, i) => {
      const e = layerEase(s.lead, k), z = k * GAP * (2 * e - 1) * intro;
      solids[i].visible = e <= 0.5; solids[i].position.z = z - THICK;
      rings[i].visible = e > 0.5; rings[i].position.z = z;
      const col = mix(C.e1, C.accent, s.ahead * (k === 1 ? 1 : 0.6));
      rings[i].material.uniforms.uColor.value = col; rings[i].material.uniforms.uSide.value = col;
    });
    if (!s.echo) paintLayer(top, { tint: s.tint || 0 }, 0); // tint: the mark flashes the signal colour (the waitlist's refused write)
    const f = s.fetch, zSrc = 2 * GAP * (2 * layerEase(s.lead, 2) - 1) * intro;
    packets.forEach((m, j) => {
      const q = f ? Math.max(0, Math.min(1, f.q * 1.3 - j * 0.13)) : 0, on = f && q > 0 && q < 1;
      m.visible = !!on; if (!on) return;
      const at = track[(f.i * 41 + j * 67 + 9) % track.length], e = q * q * (3 - 2 * q), sc = 0.35 + 0.65 * Math.sin(Math.PI * q);
      m.position.set(at.x, at.y, zSrc + (2 - zSrc) * e); m.scale.setScalar(sc);
      const col = f.early ? C.accent : C.wait; m.material.uniforms.uColor.value = col; m.material.uniforms.uSide.value = col;
    });
    renderer.render(scene, cam);
  }
  // Figure 1 (Guard): each layer placed by hand. `at` is depth in echo steps (0 = level with the mark,
  // 1 and 2 = the echo slots, negative = in front of it); `base` picks its colour by depth (0 mark, 1 echo-1,
  // 2 echo-2), `tint` mixes in the signal colour and `fade` sinks it into the background.
  const baseCol = (b) => (b <= 1 ? mix(C.mark, C.e1, Math.max(0, b)) : mix(C.e1, C.e2, Math.min(1, b - 1)));
  const paintLayer = (m, l, b) => { const col = mix(mix(baseCol(b), C.accent, l.tint || 0), C.bg, l.fade || 0); m.material.uniforms.uColor.value = col; m.material.uniforms.uSide.value = mix(col, C.bg, 0.38); };
  function layers(echo, tp, intro) {
    echo.forEach((l, i) => {
      solids[i].visible = (l.fade || 0) < 0.98; rings[i].visible = false;
      solids[i].position.z = -l.at * GAP * intro - THICK; paintLayer(solids[i], l, l.base == null ? l.at : l.base);
    });
    top.position.z = -tp.at * GAP * intro - THICK; paintLayer(top, tp, 0);
  }
  function dispose() { rig.traverse((o) => o.material && o.material.dispose()); [slabGeo, ringGeo, lidGeo, dotGeo].forEach((g) => g.dispose()); renderer.dispose(); renderer.forceContextLoss(); }

  readColors(); resize();
  // compiles the shaders before the first frame (in parallel where the browser has KHR_parallel_shader_compile), so that frame is not one long task
  const compile = () => renderer.compileAsync(scene, cam);
  return { render, resize, readColors, dispose, compile };
}

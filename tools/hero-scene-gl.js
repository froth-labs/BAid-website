// The hero scene, browser side (bundled with three.js by esbuild in tools/hero-scene.mjs; never shipped to the site).
// Seven upright glass slabs, successive versions of one record, in a fanned row in the void; the fourth is orange and
// slides out of line toward the camera. Rendered offline, so quality wins over speed:
// - The slabs are drawn one at a time, back to front, each over an opaque full-screen "backdrop" that holds everything
//   drawn so far. three.js transmission only sees opaque objects, so this lets every frosted slab blur the slabs behind it.
// - Supersampled (P.ss x P.ss per output pixel) in half-float targets, tone mapped (Khronos PBR Neutral) and dithered once at the end.
// - Depth of field is faked: the accumulated image is blurred a little after each slab behind the focus slab,
//   and the dust motes are drawn as soft discs that grow with their distance from the focus plane.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

let P, R, cam, scene, backdrop, slabs, motesBack, motesFront, A, B, post, postCam, quad, blurMat, finalMat;

const rng = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * t * (t * (t * 6 - 15) + 10); };
const TAU = Math.PI * 2, rad = (d) => (d * Math.PI) / 180;
const FULL = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

function motes(rand, n, centre, size) {
  const pos = new Float32Array(n * 3), seed = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    pos.set([0, 1, 2].map((k) => centre.getComponent(k) + (rand() - 0.5) * size[k]), i * 3);
    seed.set([rand() * TAU, rand() * TAU, 0.4 + rand() * 0.6, rand()], i * 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
  const m = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uFocus: { value: 5 }, uPx: { value: 1 }, uColor: { value: new THREE.Color(P.bone).multiplyScalar(P.moteGain) } },
    vertexShader: `attribute vec4 aSeed; uniform float uT, uFocus, uPx; varying float vA;
      void main(){
        // a slow closed drift: one turn per loop, so frame 0 and the end of the loop match
        vec3 p = position + vec3(sin(6.2831853 * uT + aSeed.x), 0.6 * sin(6.2831853 * uT + aSeed.y), 0.4 * cos(6.2831853 * uT + aSeed.x)) * 0.06;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float coc = abs(-mv.z - uFocus) * 9.0;          // circle of confusion, in output pixels
        float size = (1.6 + coc) * aSeed.z;
        gl_PointSize = size * uPx;
        vA = aSeed.w * clamp(2.6 / (size * size), 0.0, 1.0); // a defocused mote spreads the same light over a larger disc
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform vec3 uColor; varying float vA;
      void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.72, r) * (0.75 + 0.25 * smoothstep(0.55, 0.95, r)); gl_FragColor = vec4(uColor * a * vA, 1.0); }`,
    blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, transparent: true,
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; return pts;
}

function environment() {
  // A black room with three emitters: the narrow key strip (upper right), a soft rim panel (behind left) and a faint top.
  // Only reflections use it; it is what draws the thin line of light along the bevels.
  const env = new THREE.Scene();
  const panel = (w, h, gain, dir) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(P.bone).multiplyScalar(gain), side: THREE.DoubleSide }));
    m.position.copy(new THREE.Vector3(...dir).normalize().multiplyScalar(6)); m.lookAt(0, 0, 0); env.add(m); return m; };
  panel(...P.envKey); panel(...P.envRim); panel(...P.envTop);
  const pm = new THREE.PMREMGenerator(R); const tex = pm.fromScene(env, 0.01).texture; pm.dispose(); return tex;
}

window.setup = (params) => {
  P = params;
  const W = P.w * P.ss, H = P.h * P.ss, canvas = document.querySelector('canvas');
  R = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  R.setPixelRatio(1); R.setSize(P.w, P.h, false);
  R.toneMapping = THREE.NoToneMapping; // tone mapping happens once, in the final pass
  R.transmissionResolutionScale = 0.5; // what a slab sees through itself is blurred anyway
  const target = () => new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: P.msaa });
  A = target(); B = target();

  scene = new THREE.Scene();
  scene.environment = environment();
  scene.environmentIntensity = P.envGain;
  scene.fog = new THREE.Fog(new THREE.Color(P.ground), P.dist + P.fog[0], P.dist + P.fog[1]); // rear slabs sink into the void (distances past the look point)
  cam = new THREE.PerspectiveCamera(P.fov, P.w / P.h, 0.1, 50);

  const key = new THREE.SpotLight(new THREE.Color(P.bone), P.keyGain, 0, rad(P.keyCone), 1, 0);
  key.position.set(...P.keyPos); key.target.position.set(...P.keyAt); scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(new THREE.Color(P.bone), P.rimGain); rim.position.set(...P.rimPos); scene.add(rim);
  scene.add(new THREE.HemisphereLight(new THREE.Color(P.bone), new THREE.Color(P.ground), P.fillGain));

  // the backdrop: a full-screen opaque quad showing what has been drawn so far (or the bare void for the first pass)
  backdrop = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { map: { value: null }, uUse: { value: 0 }, uGround: { value: new THREE.Color(P.ground) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.999, 1.0); }',
    fragmentShader: 'uniform sampler2D map; uniform float uUse; uniform vec3 uGround; varying vec2 vUv; void main(){ gl_FragColor = vec4(mix(uGround, texture2D(map, vUv).rgb, uUse), 1.0); }',
    depthTest: false, depthWrite: false,
  }));
  backdrop.frustumCulled = false; backdrop.renderOrder = -1; scene.add(backdrop);

  const geo = new RoundedBoxGeometry(P.thick, P.height, P.width, 7, P.bevel);
  // aEdge: 0 on the two big faces, 1 on the thin edges (the slab's faces point along x)
  const nx = geo.attributes.normal.array; geo.setAttribute('aEdge', new THREE.BufferAttribute(Float32Array.from({ length: nx.length / 3 }, (_, i) => 1 - Math.abs(nx[i * 3])), 1));
  // Milky glass scatters the key light inside it: a glow that rises toward the top and gathers in the edges (light piping).
  // Faked as extra emission, because real scattering is out of reach of a rasteriser.
  const glass = (color, o, [body, edge]) => {
    const c = new THREE.Color(color), m = new THREE.MeshPhysicalMaterial({ color: c, emissive: c, attenuationColor: c, ior: 1.5, clearcoat: 1, clearcoatRoughness: 0.03, specularIntensity: 1, ...o });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uGlow: { value: new THREE.Vector3(body, edge, P.height) }, uTint: { value: c } });
      s.vertexShader = s.vertexShader.replace('void main() {', 'attribute float aEdge; varying float vEdge; varying float vH;\nvoid main() { vEdge = aEdge; vH = position.y;');
      s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform vec3 uGlow, uTint; varying float vEdge; varying float vH;\nvoid main() {')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  float hh = clamp(vH / uGlow.z + 0.5, 0.0, 1.0);\n  totalEmissiveRadiance += uTint * (uGlow.x * hh * hh + uGlow.y * vEdge * vEdge * (0.35 + 0.65 * hh));');
    };
    return m;
  };
  const bone = glass(P.bone, P.boneGlass, P.boneGlow), orange = glass(P.orange, P.orangeGlass, P.orangeGlow);
  slabs = Array.from({ length: P.n }, (_, i) => { const m = new THREE.Mesh(geo, i === P.odd ? orange : bone); m.visible = false; scene.add(m); return m; });

  const rand = rng(P.seed);
  // motes behind the row (seen through the glass) and a few between it and the camera (big soft discs, out of focus)
  const toCam = new THREE.Vector3(-Math.sin(rad(P.az)), Math.sin(rad(P.el)), Math.cos(rad(P.az))), look = new THREE.Vector3(...P.look);
  motesBack = motes(rand, P.motes[0], look.clone().addScaledVector(toCam, -2.2), [5, 3.8, 3]);
  motesFront = motes(rand, P.motes[1], look.clone().addScaledVector(toCam, P.dist * 0.45), [2.6, 2.4, 2.6]);
  motesBack.visible = motesFront.visible = false; scene.add(motesBack, motesFront);

  post = new THREE.Scene(); postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; post.add(quad);
  blurMat = new THREE.ShaderMaterial({
    uniforms: { map: { value: null }, uDir: { value: new THREE.Vector2() } },
    vertexShader: FULL,
    fragmentShader: `uniform sampler2D map; uniform vec2 uDir; varying vec2 vUv;
      void main(){ vec3 c = vec3(0.0); float w = 0.0;
        for (int i = -6; i <= 6; i++) { float k = exp(-float(i * i) / 18.0); c += texture2D(map, vUv + uDir * float(i) / 3.0).rgb * k; w += k; }
        gl_FragColor = vec4(c / w, 1.0); }`,
    depthTest: false, depthWrite: false,
  });
  finalMat = new THREE.ShaderMaterial({
    uniforms: { map: { value: null }, uExposure: { value: P.exposure }, uVignette: { value: P.vignette } },
    vertexShader: FULL,
    fragmentShader: `uniform sampler2D map; uniform float uExposure, uVignette; varying vec2 vUv;
      // Khronos PBR Neutral: keeps the orange's hue and the bone's warmth
      vec3 neutral(vec3 c){ float x = min(c.r, min(c.g, c.b)); float off = x < 0.08 ? x - 6.25 * x * x : 0.04; c -= off;
        float peak = max(c.r, max(c.g, c.b)); if (peak < 0.76) return c; float d = 0.24; float np = 1.0 - d * d / (peak + d - 0.76);
        c *= np / peak; float g = 1.0 - 1.0 / (0.15 * (peak - np) + 1.0); return mix(c, vec3(np), g); }
      vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
      float hash(vec2 p){ p = fract(p * vec2(443.897, 441.423)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
      void main(){
        ivec2 o = ivec2(gl_FragCoord.xy) * ${P.ss}; vec3 c = vec3(0.0);
        for (int y = 0; y < ${P.ss}; y++) for (int x = 0; x < ${P.ss}; x++) c += texelFetch(map, o + ivec2(x, y), 0).rgb;
        c /= float(${P.ss * P.ss});
        vec2 q = vUv - 0.5; c *= 1.0 - uVignette * smoothstep(0.25, 0.75, length(q * vec2(0.8, 1.0)) * 1.25);
        c = srgb(clamp(neutral(c * uExposure), 0.0, 1.0));
        c += (hash(gl_FragCoord.xy) + hash(gl_FragCoord.yx + 7.0) - 1.0) / 255.0; // triangular dither against banding
        gl_FragColor = vec4(c, 1.0); }`,
    depthTest: false, depthWrite: false,
  });
};

function draw(objects) {
  for (const o of [...slabs, motesBack, motesFront]) o.visible = objects.includes(o);
  backdrop.material.uniforms.map.value = A.texture;
  R.setRenderTarget(B); R.render(scene, cam);
  backdrop.material.uniforms.uUse.value = 1;
  [A, B] = [B, A];
}
function blur(px) {
  quad.material = blurMat;
  for (const d of [[px / A.width, 0], [0, px / A.height]]) {
    blurMat.uniforms.map.value = A.texture; blurMat.uniforms.uDir.value.set(...d);
    R.setRenderTarget(B); R.render(post, postCam); [A, B] = [B, A];
  }
}

// t in [0, 1): one loop. Everything is a periodic function of t, so t = 1 renders the same image as t = 0.
window.frame = (t) => {
  const w = TAU * t;
  // camera: a slow orbit out and back
  const az = rad(P.az + P.orbit * (1 - Math.cos(w)) / 2), el = rad(P.el), [tx, ty, tz] = P.look;
  cam.position.set(tx - P.dist * Math.sin(az) * Math.cos(el), ty + P.dist * Math.sin(el), tz + P.dist * Math.cos(az) * Math.cos(el));
  cam.lookAt(tx, ty, tz);
  // the odd slab: out of line at t = 0, back into line, the stack settles, then it glides out again
  const out = 1 - smooth(...P.backAt, t) + smooth(...P.outAt, t);
  const since = t - P.backAt[1], ring = since > 0 ? Math.exp(-since * 14) * Math.sin(since * TAU * 5) * (1 - smooth(P.backAt[1] + 0.1, P.outAt[0], t)) : 0;
  const bob = Math.sin(w) * P.bob;
  slabs.forEach((m, i) => {
    const d = i - P.odd, push = d ? Math.sign(d) * P.settle * ring / Math.abs(d) : 0;
    m.position.set((i - P.odd) * P.gap + push, bob * (1 + 0.15 * d), i === P.odd ? P.rest + out * P.slide - P.settle * 2 * ring : 0);
    m.rotation.set(0, rad(d * P.fan), 0);
  });
  for (const pts of [motesBack, motesFront]) { pts.material.uniforms.uT.value = t; pts.material.uniforms.uFocus.value = cam.position.distanceTo(slabs[P.odd].position); pts.material.uniforms.uPx.value = P.ss; }
  scene.updateMatrixWorld(); cam.updateMatrixWorld();

  // pass 0: the void and the motes behind the row; then each slab, back to front (the camera stays on the -x side of every slab)
  backdrop.material.uniforms.uUse.value = 0;
  draw([motesBack]);
  for (let i = P.n - 1; i >= 0; i--) {
    draw([slabs[i]]);
    const past = i - P.odd; if (past > 0) blur(P.dof * past * P.ss); // slabs behind the focus soften with depth
  }
  draw([motesFront]);

  quad.material = finalMat; finalMat.uniforms.map.value = A.texture;
  R.setRenderTarget(null); R.render(post, postCam);
  return R.domElement.toDataURL('image/png');
};

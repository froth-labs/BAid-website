// Figure 1: two agents, one record. A reads, B reads, B writes, then A writes from its old copy.
// The switch sets BAiD Guard to off (B's change is lost, silently), report (lost, and flagged)
// or protect (A's write is refused; A reads again and writes on top). Until someone touches the
// switch, the figure plays each setting in turn, changing over in the pause between runs.
// The markup already holds the finished state of every setting (templates.mjs) and CSS shows the
// checked one, so without JavaScript, or with motion reduced, the figure is complete and still.
// Here a clock replays it: items arrive as the playhead reaches them, and the BAiD mark's echo
// layers (older copies of the record) move with each write. The three.js mark loads lazily on top.
import { reduce } from './motion.js';
import { ECHO_STEP } from './schedule.js';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const out = (x) => 1 - Math.pow(1 - clamp(x), 3);
const SPEED = 1;      // timeline seconds per real second
const HOLD = 2.4;     // pause on the finished state before the next setting (auto play)
const LEAD_IN = 1.5;  // let the figure arrive before the first event
const MODES = ['off', 'report', 'protect'];

// Where the mark's layers are at time t. Two echoes (older copies) and the top (current record).
export function markAt(t, mode, E) {
  const e = [{ at: 1, tint: 0, fade: 0 }, { at: 2, tint: 0, fade: 0 }], top = { at: 0, tint: 0, fade: 0 };
  // a write lands: the new version drops onto the stack and the older copies are pushed one step back
  const land = (t0) => {
    if (t < t0) return;
    const u = ease((t - t0) / 0.8), v = out((t - t0) / 0.5);
    e[0].at = u; e[1].at = 1 + u; e[0].base = e[0].at; e[1].base = e[1].at;
    top.at = -0.55 * (1 - v); top.fade = 1 - v;
  };
  land(E.bWrite);
  if (t < E.aWrite) return { echo: e, top };
  if (mode === 'protect') {
    // A's old copy (echo 1) rises in orange, stops short of the record, and falls back
    const x = (t - E.aWrite) / 0.9;
    const lift = x < 1 ? Math.sin(Math.PI * x) * 0.78 : x < 1.6 ? Math.sin(Math.PI * (x - 1) / 0.6) * 0.14 : 0;
    e[0].at = 1 - lift; e[0].base = 1; e[0].tint = 1 - ease((t - E.aReread) / 0.5);
    land(E.aWrite2);
    return { echo: e, top };
  }
  // off / report: A's old copy climbs over the record; B's version drops behind and fades (lost)
  const u = ease((t - E.aWrite) / 0.8), w = ease((t - E.aWrite - 0.35) / 0.9);
  // without Guard the old copy lands looking like any other write (silent); in report mode it turns orange
  e[0].at = 1 - 1.32 * u; e[0].base = mode === 'off' ? 1 - u : 1; e[0].tint = mode === 'report' ? u : 0;
  top.at = w; top.fade = 0.55 * w;
  e[1].at = 2 + 0.6 * w; e[1].fade = w;
  return { echo: e, top };
}

export function init(fig) {
  const data = JSON.parse(fig.querySelector('[data-guard-data]').textContent);
  const E = data.events, END = data.end, say = data.say;
  const $ = (s) => fig.querySelector(s), $$ = (s) => [...fig.querySelectorAll(s)];
  const stage = $('[data-stage]'), canvas = $('[data-mark-canvas]'), head = $('.g-head');
  const stateEl = $('.g-state'), stateText = $('[data-state]'), radios = $$('input[name="guard"]');
  const svg = $('.mark--stage'), top = svg.querySelector('.mark-top'), echoes = [1, 2].map((k) => svg.querySelector(`[data-echo="${k}"]`));
  const items = $$('[data-at]').map((el) => ({ el, at: +el.dataset.at, grow: el.hasAttribute('data-grow') ? [+el.dataset.from, +el.dataset.to] : null, lostAt: el.dataset.lostAt ? +el.dataset.lostAt : null, on: null, lost: null, p: null }));
  // the status line, by setting: [time, key into `say`]
  const script = {
    common: [[-Infinity, 'start'], [E.aRead, 'aRead'], [E.bRead, 'bRead'], [E.bWrite, 'bWrite']],
    off: [[E.aWrite, 'aWrite'], [E.aWrite + 0.7, 'lost']],
    report: [[E.aWrite, 'aWrite'], [E.aWrite + 0.5, 'flag']],
    protect: [[E.aWrite, 'refused'], [E.aReread, 'aReread'], [E.aWrite2, 'aWrite2'], [E.aWrite2 + 0.7, 'kept']],
  };
  const tone = { lost: 'is-lost', flag: 'is-guard', refused: 'is-guard', kept: 'is-kept' };

  const st = { t: -LEAD_IN, intro: 0, touched: false, visible: true, last: 0, raf: 0, mark3d: null, key: '', shown: null, from: null, blend: 1 };
  const mode = () => (radios.find((r) => r.checked) || radios[0]).value;

  function paint() {
    const t = st.t, m = mode();
    fig.dataset.mode = m;
    for (const it of items) {
      const on = t >= it.at;
      if (on !== it.on) { it.el.classList.toggle('is-on', on); it.on = on; }
      if (it.grow) { const p = clamp((t - it.grow[0]) / (it.grow[1] - it.grow[0])).toFixed(3); if (p !== it.p) { it.el.style.setProperty('--p', p); it.p = p; } }
      if (it.lostAt != null) { const lost = t >= it.lostAt; if (lost !== it.lost) { it.el.classList.toggle('is-lost', lost); it.lost = lost; } }
    }
    head.style.left = ((clamp(t, 0, END) / END) * 100).toFixed(3) + '%';
    head.style.opacity = t < 0 || t > END ? 0 : 1;
    // status line: the latest event; each new line arrives out of a blur
    let key = 'start';
    for (const [at, k] of [...script.common, ...script[m]]) if (t >= at) key = k;
    if (key !== st.key) {
      st.key = key; stateText.textContent = say[key];
      stateEl.className = 'g-state mono ' + (tone[key] || '');
      if (fig.classList.contains('is-play')) { stateText.classList.remove('is-new'); void stateText.offsetWidth; stateText.classList.add('is-new'); }
    }
    let L = markAt(t, m, E);
    if (st.from && st.blend < 1) L = mixLayers(st.from, L, ease(st.blend));
    st.shown = L;
    if (st.mark3d) st.mark3d.render({ echo: L.echo, top: L.top, intro: st.intro, done: true, pos: 0, live: 0, ahead: 0, tiltX: 0, tiltY: 0, fetch: null });
    else paintSvg(L);
  }

  // SVG mark: same layers, drawn as translated copies; a layer in front of the record is moved after it in the DOM
  let order = '';
  const mixCol = (b, tint, fade) => {
    const base = b <= 1 ? `color-mix(in srgb, var(--echo-1) ${Math.round(clamp(b) * 100)}%, var(--mark))` : `color-mix(in srgb, var(--echo-2) ${Math.round(clamp(b - 1) * 100)}%, var(--echo-1))`;
    return `color-mix(in srgb, var(--bg) ${Math.round((fade || 0) * 100)}%, color-mix(in srgb, var(--accent) ${Math.round((tint || 0) * 100)}%, ${base}))`;
  };
  function paintSvg(L) {
    const put = (g, l, b) => { g.style.transform = `translateY(${(l.at * ECHO_STEP * st.intro).toFixed(2)}px)`; g.style.stroke = mixCol(b, l.tint, l.fade); g.style.opacity = l.fade > 0.98 ? 0 : 1; };
    L.echo.forEach((l, i) => put(echoes[i], l, l.base == null ? l.at : l.base));
    put(top, L.top, 0);
    const layers = [[echoes[0], L.echo[0].at], [echoes[1], L.echo[1].at], [top, L.top.at + 0.001]].sort((a, b) => b[1] - a[1]);
    const o = layers.map(([g]) => g.getAttribute('class')).join();
    if (o !== order) { order = o; layers.forEach(([g]) => svg.append(g)); }
  }

  // when the clock jumps back (next setting, or a new choice), the mark glides to its new state instead of snapping
  const lerp = (a, b, k) => a + (b - a) * k;
  const mixL = (a, b, k) => ({ at: lerp(a.at, b.at, k), base: lerp(a.base ?? a.at, b.base ?? b.at, k), tint: lerp(a.tint || 0, b.tint || 0, k), fade: lerp(a.fade || 0, b.fade || 0, k) });
  const mixLayers = (a, b, k) => ({ echo: a.echo.map((l, i) => mixL(l, b.echo[i], k)), top: mixL(a.top, b.top, k) });
  const rewind = (t) => { if (st.shown) { st.from = st.shown; st.blend = 0; } st.t = t; };

  function tick(now) {
    st.raf = 0;
    const dt = Math.min(0.05, (now - (st.last || now)) / 1000); st.last = now;
    st.intro += (1 - st.intro) * (1 - Math.exp(-dt * 2.4)); if (1 - st.intro < 0.002) st.intro = 1;
    st.t += dt * SPEED; if (st.blend < 1) st.blend = Math.min(1, st.blend + dt / 0.8);
    if (!st.touched && !st.hover && st.t > END + HOLD) { // next setting, in the pause between runs (not while someone is looking closely)
      const next = MODES[(MODES.indexOf(mode()) + 1) % MODES.length];
      radios.forEach((r) => { r.checked = r.value === next; });
      rewind(-0.6);
    }
    paint();
    if (st.touched && st.t > END + 1 && st.intro === 1 && st.blend === 1) return; // finished and nothing moving: stop the clock
    run();
  }
  function run() { if (!st.raf && st.visible && !document.hidden && !reduce.matches) st.raf = requestAnimationFrame(tick); }
  function stop() { if (st.raf) cancelAnimationFrame(st.raf); st.raf = 0; st.last = 0; }

  function still() { // motion reduced: no clock, every setting shown finished
    stop(); fig.classList.remove('is-play', 'is-auto'); st.intro = 1; st.blend = 1; st.t = END + 1; paint();
  }
  function play() { fig.classList.add('is-play'); if (!st.touched) fig.classList.add('is-auto'); run(); }

  function choose(m, { user = true, finish = false } = {}) {
    radios.forEach((r) => { r.checked = r.value === m; });
    if (user) { st.touched = true; fig.classList.add('is-touched'); fig.classList.remove('is-auto'); }
    if (reduce.matches || finish) { st.t = END + 1; st.intro = 1; st.blend = 1; paint(); return; }
    // replay from just before the settings part ways, so the difference plays out in front of you
    rewind(Math.min(Math.max(st.t, 0), E.aWrite - 0.7));
    paint(); run();
  }
  radios.forEach((r) => r.addEventListener('change', () => { if (r.checked) choose(r.value); }));
  // reaching the switch by keyboard counts as touching it: the setting stays put from then on
  $('.g-ctl').addEventListener('focusin', () => { if (!st.touched) { st.touched = true; fig.classList.add('is-touched'); fig.classList.remove('is-auto'); } });
  fig.addEventListener('pointerenter', () => { st.hover = true; });
  fig.addEventListener('pointerleave', () => { st.hover = false; });

  // pause when off screen or in a background tab
  new IntersectionObserver(([en]) => { st.visible = en.isIntersecting; if (st.visible) run(); else stop(); }, { rootMargin: '80px' }).observe(fig);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : run()));
  document.addEventListener('baid:view', () => { stop(); requestAnimationFrame(run); });
  reduce.addEventListener('change', () => {
    if (reduce.matches) { fig.classList.remove('is-3d'); still(); }
    else { if (st.mark3d) fig.classList.add('is-3d'); else load3d(); rewind(st.touched ? E.aWrite - 0.7 : -0.6); play(); }
  });

  // three.js mark: only with WebGL, motion allowed, and not in data-saver mode
  async function load3d() {
    if (st.mark3d || reduce.matches || (navigator.connection && navigator.connection.saveData)) return;
    try {
      const probe = document.createElement('canvas');
      if (!(probe.getContext('webgl2') || probe.getContext('webgl'))) return;
      await new Promise((r) => ('requestIdleCallback' in window ? requestIdleCallback(r, { timeout: 1500 }) : setTimeout(r, 200))); // first paint and headline go first
      const { createMark } = await import('../../mark3d.js');
      st.mark3d = createMark(canvas);
      new ResizeObserver(() => st.mark3d && st.mark3d.resize()).observe(stage);
      document.addEventListener('baid:theme', () => { if (st.mark3d) { st.mark3d.readColors(); paint(); } });
      canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); fig.classList.remove('is-3d'); st.mark3d = null; order = ''; paint(); });
      paint(); fig.classList.add('is-3d');
    } catch (err) { console.warn('3D mark unavailable, using the SVG mark.', err); }
  }
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 300));
  new IntersectionObserver(([en], io) => { if (en.isIntersecting) { io.disconnect(); idle(load3d); } }, { rootMargin: '200px' }).observe(fig);

  if (reduce.matches) still(); else { paint(); play(); }
  // used by tools/shots.mjs: 0 = off, 0.5 = report, 1 = protect, shown finished
  window.__baidDemo = { set: (v) => choose(v < 0.25 ? 'off' : v < 0.75 ? 'report' : 'protect', { finish: true }), state: st };
}

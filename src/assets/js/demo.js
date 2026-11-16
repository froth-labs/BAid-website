// The hero figure. Drag the mark (or the slider) to move the agent's memory from behind it
// to ahead of it. Until someone touches it, it plays both states by itself.
// The SVG mark works on its own; the three.js mark loads lazily on top when WebGL and motion allow.
import { schedule, fmt, pct, layerEase, ECHO_STEP } from './schedule.js';
import { reduce } from './motion.js';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const SPEED = 1.1;    // run-seconds per real second
const HOLD = 2.6;     // pause at the end of a run, in run-seconds

export function init(fig, demo) {
  const steps = demo.steps, T0 = schedule(steps, 0).total;
  const $ = (s) => fig.querySelector(s), $$ = (s) => [...fig.querySelectorAll(s)];
  const stage = $('[data-stage]'), slider = $('[data-lead]'), canvas = $('[data-mark-canvas]');
  const stateEl = $('.fig-state'), stateText = $('[data-state]');
  const statTotal = $('[data-stat="total"]'), statPct = $('[data-stat="pct"]');
  const echoes = [1, 2].map((k) => $(`[data-echo="${k}"]`)), rings = [1, 2].map((k) => $(`[data-ring="${k}"]`));
  const comets = $$('[data-comet]');
  // motion setting: see motion.js

  // ---- trace lanes ----
  const lanes = { agent: $('[data-lane="agent"]'), memory: $('[data-lane="memory"]') };
  const mk = (cls, lane) => { const el = document.createElement('i'); el.className = cls; lane.append(el); return el; };
  lanes.agent.textContent = ''; lanes.memory.textContent = '';
  const rows = steps.map((s) => {
    const row = { think: mk('tb tb-think', lanes.agent) };
    if (s.wait > 0) { row.wait = mk('tb tb-wait', lanes.agent); row.fetch = mk('tb tb-fetch', lanes.memory); row.live = mk('tb tb-live', row.fetch); }
    return row;
  });
  const heads = [mk('trace-head', lanes.agent), mk('trace-head', lanes.memory)];

  const st = { lead: 0, target: 0, t: 0, live: 0, ahead: 0, intro: 0, auto: 0, touched: false, tiltX: 0, tiltY: 0, tx: 0, ty: 0, sched: null, mark3d: null, visible: true, last: 0, raf: 0 };
  const P = (x) => ((x / T0) * 100).toFixed(3) + '%';

  function layout() {
    const s = (st.sched = schedule(steps, st.lead));
    s.segs.forEach((g, i) => {
      const r = rows[i];
      r.think.style.left = P(g.thinkStart); r.think.style.width = P(g.thinkEnd - g.thinkStart);
      if (!r.fetch) return;
      r.wait.style.left = P(g.thinkEnd); r.wait.style.width = P(g.wait);
      const dur = g.fetchEnd - g.fetchStart, over = clamp((g.thinkEnd - g.fetchStart) / dur);
      r.fetch.style.left = P(g.fetchStart); r.fetch.style.width = P(dur);
      r.live.style.width = (over * 100).toFixed(2) + '%';
    });
    statTotal.textContent = fmt(s.total); statPct.textContent = pct(s.waitPct);
    fig.style.setProperty('--lead', st.lead.toFixed(3)); fig.dataset.state = st.lead > 0.6 ? 'ahead' : st.lead < 0.4 ? 'behind' : 'mid';
    slider.setAttribute('aria-valuetext', st.target < 0.1 ? 'behind the agent' : st.target > 0.9 ? 'ahead of the agent' : `${Math.round(st.target * 100)} percent of the way ahead`);
    // SVG mark: echo layers slide from below the mark (shadows) to above it (outlines)
    [1, 2].forEach((k, i) => {
      const e = layerEase(st.lead, k), y = (k * ECHO_STEP * (1 - 2 * e) * st.intro).toFixed(2);
      echoes[i].style.transform = rings[i].style.transform = `translateY(${y}px)`;
      echoes[i].style.opacity = e <= 0.5 ? 1 : 0; rings[i].style.opacity = e > 0.5 ? 1 : 0;
    });
  }

  function phase(t) { // where the agent is at run-time t
    const s = st.sched; let done = 0;
    for (const g of s.segs) {
      const d = g.thinkEnd - g.thinkStart;
      if (t < g.thinkEnd) return { kind: 'think', pos: (done + Math.max(0, t - g.thinkStart)) / s.think, g };
      done += d;
      if (t < g.thinkEnd + g.wait) return { kind: 'wait', pos: done / s.think, g };
    }
    return { kind: 'done', pos: 1 };
  }

  function paint(dt) {
    const s = st.sched, ph = phase(st.t), k = 1 - Math.exp(-dt * 14);
    const fg = s.segs.find((g) => g.fetchEnd && st.t >= g.fetchStart && st.t < g.fetchEnd);
    const early = !!fg && st.t < fg.thinkEnd;
    st.live += ((ph.kind === 'think' ? 1 : 0) - st.live) * k;
    st.ahead += ((early ? 1 : 0) - st.ahead) * k;
    const label = ph.kind === 'think' ? 'agent: thinking' : ph.kind === 'wait' ? `agent: waiting on ${ph.g.store}` : `agent: done in ${fmt(s.total)} ${demo.unit}`;
    if (stateText.textContent !== label) stateText.textContent = label;
    stateEl.classList.toggle('is-live', ph.kind === 'think'); stateEl.classList.toggle('is-wait', ph.kind === 'wait');
    const x = P(Math.min(st.t, s.total));
    heads.forEach((h) => { h.style.left = x; h.style.opacity = ph.kind === 'done' ? 0.35 : 1; });
    rings.forEach((r) => r.classList.toggle('is-live', early));
    if (st.mark3d) st.mark3d.render({ lead: st.lead, intro: st.intro, pos: ph.pos, live: ph.kind === 'done' ? 0 : st.live, ahead: st.ahead, done: ph.kind === 'done', tiltX: st.tiltX, tiltY: st.tiltY,
      fetch: null });
    else comets.forEach((c, i) => {
      const local = ph.pos * 2 - i, on = ph.kind !== 'done' && local > 0 && local <= 1;
      c.style.opacity = on ? 1 : 0; c.style.strokeDashoffset = (0.15 - local).toFixed(4);
      c.style.stroke = ph.kind === 'think' ? '' : 'var(--wait)';
    });
  }

  function tick(now) {
    st.raf = 0;
    const dt = Math.min(0.05, (now - (st.last || now)) / 1000); st.last = now;
    // Until someone touches it, the figure shows one state per run and changes over only in the
    // pause between runs, when nothing else is moving.
    if (!st.touched && !st.flipped && st.sched && st.t > st.sched.total + HOLD * 0.3) { st.flipped = true; st.target = st.target > 0.5 ? 0 : 1; slider.value = Math.round(st.target * 100); }
    const introWas = st.intro; st.intro += (1 - st.intro) * (1 - Math.exp(-dt * 2.4)); if (1 - st.intro < 0.002) st.intro = 1;
    if (st.lead !== st.target || st.intro !== introWas) {
      st.lead += (st.target - st.lead) * (1 - Math.exp(-dt * (st.touched ? 10 : 3.2)));
      if (Math.abs(st.target - st.lead) < 0.001) st.lead = st.target;
      layout();
    }
    st.t += dt * SPEED; if (st.t > st.sched.total + HOLD) { st.t = 0; st.flipped = false; }
    const sway = 0;
    st.tiltY += (st.ty + sway - st.tiltY) * (1 - Math.exp(-dt * 5)); st.tiltX += (st.tx - st.tiltX) * (1 - Math.exp(-dt * 5));
    paint(dt);
    run();
  }
  function run() { if (!st.raf && st.visible && !document.hidden && !reduce.matches) st.raf = requestAnimationFrame(tick); }
  function stop() { if (st.raf) cancelAnimationFrame(st.raf); st.raf = 0; st.last = 0; }

  function still() { // reduced motion: no clock, no 3D, the slider still tells the whole story
    stop(); st.intro = 1; st.lead = st.target; layout();
    heads.forEach((h) => { h.style.display = 'none'; }); comets.forEach((c) => { c.style.opacity = 0; });
    stateText.textContent = st.lead < 0.5 ? 'memory behind: the agent waits at every step' : 'memory ahead: the agent keeps moving';
    stateEl.classList.toggle('is-live', st.lead >= 0.5); stateEl.classList.toggle('is-wait', st.lead < 0.5);
  }
  function setTarget(v, announce = true) {
    st.target = clamp(v); st.touched = true; slider.value = Math.round(st.target * 100);
    fig.classList.add('is-touched'); fig.classList.remove('is-auto');
    if (announce) document.dispatchEvent(new CustomEvent('baid:lead', { detail: { value: st.target, user: true } }));
    if (reduce.matches) still(); else { layout(); run(); }
  }

  slider.addEventListener('input', () => setTarget(slider.value / 100));
  document.addEventListener('baid:setlead', (e) => setTarget(e.detail, false));

  // drag the mark itself (mouse and pen; touch keeps scrolling the page and uses the slider)
  let drag = null;
  stage.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch' || e.button !== 0) return;
    drag = { y: e.clientY, from: st.target, h: stage.clientHeight }; stage.setPointerCapture(e.pointerId); e.preventDefault();
  });
  stage.addEventListener('pointermove', (e) => {
    const r = stage.getBoundingClientRect();
    st.ty = (clamp((e.clientX - r.left) / r.width) - 0.5) * 0.8; st.tx = (clamp((e.clientY - r.top) / r.height) - 0.5) * 0.34;
    if (drag) setTarget(drag.from + (drag.y - e.clientY) / (drag.h * 0.42));
  });
  const end = () => { drag = null; };
  stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end);
  stage.addEventListener('pointerleave', () => { if (!drag) { st.tx = 0; st.ty = 0; } });

  // pause when off-screen or in a background tab
  new IntersectionObserver(([en]) => { st.visible = en.isIntersecting; if (st.visible) run(); else stop(); }, { rootMargin: '80px' }).observe(fig);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : run()));
  document.addEventListener('baid:view', () => { stop(); requestAnimationFrame(run); });
  reduce.addEventListener('change', () => { if (reduce.matches) { fig.classList.remove('is-3d'); still(); } else { heads.forEach((h) => { h.style.display = ''; }); comets.forEach((c) => { c.style.opacity = ''; }); if (st.mark3d) fig.classList.add('is-3d'); else load3d(); if (!st.touched) fig.classList.add('is-auto'); layout(); run(); } });

  // three.js mark: only with WebGL, motion allowed, and not in data-saver mode
  async function load3d() {
    if (st.mark3d || reduce.matches || (navigator.connection && navigator.connection.saveData)) return;
    try {
      const probe = document.createElement('canvas');
      if (!(probe.getContext('webgl2') || probe.getContext('webgl'))) return;
      const { createMark } = await import('./mark3d.bundle.js');
      st.mark3d = createMark(canvas);
      new ResizeObserver(() => st.mark3d && st.mark3d.resize()).observe(stage);
      document.addEventListener('baid:theme', () => st.mark3d && st.mark3d.readColors());
      canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); fig.classList.remove('is-3d'); st.mark3d = null; });
      paint(0); fig.classList.add('is-3d');
    } catch (err) { console.warn('3D mark unavailable, using the SVG mark.', err); }
  }
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 300));
  new IntersectionObserver(([en], io) => { if (en.isIntersecting) { io.disconnect(); idle(load3d); } }, { rootMargin: '200px' }).observe(fig);

  layout();
  if (reduce.matches) still(); else { fig.classList.add('is-auto'); run(); }
  window.__baidDemo = { set: (v) => setTarget(v, false), state: st }; // used by tools/shots.mjs
}

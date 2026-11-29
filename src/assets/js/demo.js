// Figure 1: two agents, one record. A reads, B reads, B writes, then A writes from its old copy.
// The switch sets BAiD Guard to off (B's change is lost, silently), report (lost, and flagged)
// or protect (A's write is refused; A reads again and writes on top). Until someone touches the
// switch, the figure plays each setting in turn, changing over in the pause between runs.
// The markup already holds the finished state of every setting (templates.mjs) and CSS shows the
// checked one, so without JavaScript, or with motion reduced, the figure is complete and still.
// Here a clock replays it: items arrive as the playhead reaches them.
import { reduce } from './motion.js';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const SPEED = 1;      // timeline seconds per real second
const HOLD = 2.4;     // pause on the finished state before the next setting (auto play)
const LEAD_IN = 1.5;  // let the figure arrive before the first event
const MODES = ['off', 'report', 'protect'];

export function init(fig) {
  const data = JSON.parse(fig.querySelector('[data-guard-data]').textContent);
  const E = data.events, END = data.end;
  const $ = (s) => fig.querySelector(s), $$ = (s) => [...fig.querySelectorAll(s)];
  const head = $('.g-head'), radios = $$('input[name="guard"]');
  const items = $$('[data-at]').map((el) => ({ el, at: +el.dataset.at, grow: el.hasAttribute('data-grow') ? [+el.dataset.from, +el.dataset.to] : null, lostAt: el.dataset.lostAt ? +el.dataset.lostAt : null, on: null, lost: null, p: null }));

  const st = { t: -LEAD_IN, touched: false, hover: false, visible: true, last: 0, raf: 0 };
  const mode = () => (radios.find((r) => r.checked) || radios[0]).value;

  function paint() {
    const t = st.t;
    fig.dataset.mode = mode();
    for (const it of items) {
      const on = t >= it.at;
      if (on !== it.on) { it.el.classList.toggle('is-on', on); it.on = on; }
      if (it.grow) { const p = clamp((t - it.grow[0]) / (it.grow[1] - it.grow[0])).toFixed(3); if (p !== it.p) { it.el.style.setProperty('--p', p); it.p = p; } }
      if (it.lostAt != null) { const lost = t >= it.lostAt; if (lost !== it.lost) { it.el.classList.toggle('is-lost', lost); it.lost = lost; } }
    }
    head.style.left = ((clamp(t, 0, END) / END) * 100).toFixed(3) + '%';
    head.style.opacity = t < 0 || t > END ? 0 : 1;
  }

  function tick(now) {
    st.raf = 0;
    const dt = Math.min(0.05, (now - (st.last || now)) / 1000); st.last = now;
    st.t += dt * SPEED;
    if (!st.touched && !st.hover && st.t > END + HOLD) { // next setting, in the pause between runs (not while someone is looking closely)
      const next = MODES[(MODES.indexOf(mode()) + 1) % MODES.length];
      radios.forEach((r) => { r.checked = r.value === next; });
      st.t = -0.6;
    }
    paint();
    if (st.touched && st.t > END + 1) return; // finished and nothing moving: stop the clock
    run();
  }
  function run() { if (!st.raf && st.visible && !document.hidden && !reduce.matches) st.raf = requestAnimationFrame(tick); }
  function stop() { if (st.raf) cancelAnimationFrame(st.raf); st.raf = 0; st.last = 0; }

  function still() { // motion reduced: no clock, every setting shown finished
    stop(); fig.classList.remove('is-play', 'is-auto'); st.t = END + 1; paint();
  }
  function play() { fig.classList.add('is-play'); if (!st.touched) fig.classList.add('is-auto'); run(); }

  function choose(m, { user = true, finish = false } = {}) {
    radios.forEach((r) => { r.checked = r.value === m; });
    if (user) { st.touched = true; fig.classList.add('is-touched'); fig.classList.remove('is-auto'); }
    if (reduce.matches || finish) { st.t = END + 1; paint(); return; }
    // replay from just before the settings part ways, so the difference plays out in front of you
    st.t = Math.min(Math.max(st.t, 0), E.aWrite - 0.7);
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
    if (reduce.matches) still();
    else { st.t = st.touched ? E.aWrite - 0.7 : -0.6; play(); }
  });

  if (reduce.matches) still(); else { paint(); play(); }
  // used by tools/shots.mjs: 0 = off, 0.5 = report, 1 = protect, shown finished
  window.__baidDemo = { set: (v) => choose(v < 0.25 ? 'off' : v < 0.75 ? 'report' : 'protect', { finish: true }), state: st };
}

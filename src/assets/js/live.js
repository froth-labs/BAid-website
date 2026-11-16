// Live pieces below the hero: the running trace console, scenario stories, code tabs,
// the scroll-driven explainer, and the "while you were reading" counter.
import { schedule, fmt } from './schedule.js';
import { countUp } from './fx.js';

import { reduce } from './motion.js';
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const lerp = (a, b, t) => a + (b - a) * t;
const SPEED = 1.35;
const whenVisible = (el, on, off) => new IntersectionObserver(([e]) => (e.isIntersecting ? on() : off && off()), { rootMargin: '60px' }).observe(el);

// ---------- trace console ----------
export function initConsole(box, demo) {
  const list = box.querySelector('[data-lines]'), c = (k) => box.querySelector(`[data-c="${k}"]`), btns = [...box.querySelectorAll('[data-lead-btn]')];
  const lookups = demo.steps.filter((s) => s.wait > 0).length, u = demo.unit;
  let lead = 0, events = [], t = 0, shown = 0, raf = 0, last = 0, seen = false, total = 0;

  function plan() {
    const s = schedule(demo.steps, lead); total = s.total; events = [];
    s.segs.forEach((g, i) => {
      events.push({ at: g.thinkStart, dur: g.thinkEnd - g.thinkStart, kind: 'think', k: 'think', m: `step ${i + 1}` });
      if (g.fetchEnd) { const hit = g.wait < 0.3; events.push({ at: g.thinkEnd, dur: g.wait, kind: hit ? 'hit' : 'wait', k: hit ? 'ready' : 'wait', m: hit ? `${g.store}, already here` : g.store, lookup: true }); }
    });
    events.push({ at: s.total, dur: 0, kind: 'done', k: 'done', m: `${fmt(s.wait)} ${u} of it waiting`, d: `${fmt(s.total)} ${u}` });
  }
  function line(ev) {
    const li = document.createElement('li'); li.className = `tl tl-${ev.kind}`;
    const cell = (cls, text) => { const sp = document.createElement('span'); sp.className = cls; sp.textContent = text; li.append(sp); return sp; };
    cell('tl-t', fmt(ev.at).padStart(4, '0')); cell('tl-k', ev.k); cell('tl-m', ev.m);
    const bar = cell('tl-bar', ''); ev.fill = document.createElement('i'); bar.append(ev.fill);
    cell('tl-d', ev.d || `${fmt(ev.dur)} ${u}`); ev.el = li; list.append(li);
    while (list.children.length > 10) list.firstElementChild.remove();
  }
  function paint() {
    while (shown < events.length && events[shown].at <= t) line(events[shown++]);
    let waited = 0, done = 0;
    for (let i = 0; i < shown; i++) { const ev = events[i], k = ev.dur ? clamp((t - ev.at) / ev.dur) : 1;
      if (ev.fill) ev.fill.style.width = (k * 100).toFixed(1) + '%';
      if (ev.el) ev.el.classList.toggle('is-active', k < 1);
      if (ev.lookup) { waited += ev.dur * k; if (k >= 1) done++; } }
    c('elapsed').textContent = fmt(Math.min(t, total)); c('wait').textContent = fmt(waited); c('lookups').textContent = `${done}/${lookups}`;
  }
  function restart() { plan(); t = 0; shown = 0; list.textContent = ''; }
  function tick(now) {
    raf = 0; const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    t += dt * SPEED; if (t > total + 2.6) restart();
    paint(); run();
  }
  function run() { if (!raf && seen && !document.hidden && !reduce.matches) raf = requestAnimationFrame(tick); }
  function still() { restart(); t = total + 0.01; paint(); }
  function setLead(v, user) { lead = v; btns.forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.leadBtn === Math.round(v)))); if (user || reduce.matches) { reduce.matches ? still() : restart(); } }

  btns.forEach((b) => b.addEventListener('click', () => { setLead(+b.dataset.leadBtn, true); document.dispatchEvent(new CustomEvent('baid:setlead', { detail: +b.dataset.leadBtn })); }));
  document.addEventListener('baid:lead', (e) => { if (e.detail.user) setLead(e.detail.value > 0.5 ? 1 : 0, true); });
  whenVisible(box, () => { seen = true; last = 0; run(); }, () => { seen = false; });
  document.addEventListener('visibilitychange', run);
  reduce.addEventListener('change', () => { if (reduce.matches) still(); else { restart(); last = 0; run(); } });
  if (reduce.matches) still(); else restart();
}

// ---------- stories (tabs that advance by themselves until touched) ----------
export function initStories(tabsEl, panelsEl) {
  const tabs = [...tabsEl.querySelectorAll('[role="tab"]')], panels = tabs.map((t) => document.getElementById(t.getAttribute('aria-controls')));
  let i = 0, timer = 0, auto = false, seen = false; // no auto-advance: the reader chooses when to move on
  function show(n, focus) {
    i = (n + tabs.length) % tabs.length;
    tabs.forEach((t, k) => { t.setAttribute('aria-selected', String(k === i)); t.tabIndex = k === i ? 0 : -1; });
    panels.forEach((p, k) => { p.hidden = k !== i; p.classList.remove('is-on'); });
    void panels[i].offsetWidth; panels[i].classList.add('is-on');
    panels[i].querySelectorAll('[data-count]').forEach((el) => countUp(el, 900));
    if (focus) tabs[i].focus();
    arm();
  }
  function arm() { clearTimeout(timer); tabsEl.classList.toggle('is-auto', auto && seen); if (auto && seen) { const sel = tabs[i].querySelector('.story-prog'); sel.style.animation = 'none'; void sel.offsetWidth; sel.style.animation = ''; timer = setTimeout(() => show(i + 1), 6500); } }
  const stop = () => { auto = false; arm(); };
  tabs.forEach((t, k) => t.addEventListener('click', () => { stop(); show(k); }));
  tabsEl.addEventListener('keydown', (e) => {
    const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (d) { e.preventDefault(); stop(); show(i + d, true); } else if (e.key === 'Home') { e.preventDefault(); stop(); show(0, true); } else if (e.key === 'End') { e.preventDefault(); stop(); show(tabs.length - 1, true); }
  });
  panelsEl.addEventListener('pointerenter', () => { clearTimeout(timer); tabsEl.classList.remove('is-auto'); });
  panelsEl.addEventListener('pointerleave', arm);
  whenVisible(panelsEl, () => { seen = true; arm(); }, () => { seen = false; clearTimeout(timer); });
}

// ---------- code tabs (the snippet types itself in) ----------
const tint = (code) => code.replace(/&/g, '&amp;').replace(/</g, '&lt;')
  .replace(/("(?:[^"\\]|\\.)*")(\s*:)?|\b(\d+)\b|([{}\[\],])/g, (m, str, colon, num, punc) => (str ? `<span class="${colon ? 'tk-k' : 'tk-s'}">${str}</span>${colon || ''}` : num ? `<span class="tk-n">${num}</span>` : `<span class="tk-p">${punc}</span>`));
export function initCodeTabs(box, copy) {
  const tabs = [...box.querySelectorAll('[role="tab"]')], panels = tabs.map((t) => document.getElementById(t.getAttribute('aria-controls')));
  const src = panels.map((p) => p.textContent); let i = 0, raf = 0;
  function type(n) {
    cancelAnimationFrame(raf); const code = panels[n].querySelector('code'), full = src[n];
    if (reduce.matches) { code.innerHTML = tint(full); return; }
    const t0 = performance.now(), ms = Math.min(1100, full.length * 9);
    const step = (now) => { const k = clamp((now - t0) / ms); code.innerHTML = tint(full.slice(0, Math.ceil(full.length * k))); if (k < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
  }
  function show(n, focus) {
    i = (n + tabs.length) % tabs.length;
    tabs.forEach((t, k) => { t.setAttribute('aria-selected', String(k === i)); t.tabIndex = k === i ? 0 : -1; });
    panels.forEach((p, k) => { p.hidden = k !== i; });
    type(i); if (focus) tabs[i].focus();
  }
  tabs.forEach((t, k) => t.addEventListener('click', () => show(k)));
  box.querySelector('[role="tablist"]').addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); show(i + d, true); } });
  box.querySelector('[data-copy-tab]').addEventListener('click', (e) => copy(src[i], e.currentTarget));
  panels.forEach((p, k) => { p.querySelector('code').innerHTML = tint(src[k]); });
  let once = false; whenVisible(box, () => { if (!once) { once = true; type(i); } });
}

// ---------- scroll-driven explainer ----------
// One agent task drawn as a track. Scrolling plays four chapters: think, stop, repeat, memory ahead.
export function initScrolly(root, demo) {
  const NS = 'http://www.w3.org/2000/svg', svg = root.querySelector('[data-scene]');
  const el = (tag, attrs = {}, parent = svg) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); parent.append(n); return n; };
  const steps = demo.steps, base = schedule(steps, 0), T0 = base.total, X0 = 70, X1 = 930, TY = 150, FAR = 500, NEAR = 268;
  const X = (t) => X0 + (t / T0) * (X1 - X0);
  const short = (s) => ({ 'graph database': 'graph db', 'vector store': 'vector store', 'object storage': 'object storage' }[s] || s);

  el('line', { x1: X0, x2: X1, y1: TY, y2: TY, class: 'sc-rail' });
  el('text', { x: X0, y: TY - 46, class: 'sc-label' }).textContent = 'agent';
  const memLabel = el('text', { x: X0, y: FAR + 72, class: 'sc-label' }); memLabel.textContent = 'memory';
  const back = el('g', { class: 'sc-back' }), backLine = el('line', { y1: TY, y2: TY, class: 'sc-backline' }, back), backText = el('text', { y: TY + 52, class: 'sc-label sc-backtext', 'text-anchor': 'middle' }, back);
  const parts = steps.map((s) => {
    const p = { wire: null };
    if (s.wait > 0) { p.wire = el('line', { class: 'sc-wire' }); p.store = el('g', { class: 'sc-store' }); p.box = el('rect', { x: -98, y: -27, width: 196, height: 54, rx: 27 }, p.store); el('text', { y: 7, 'text-anchor': 'middle', class: 'sc-label' }, p.store).textContent = short(s.store); p.wait = el('line', { y1: TY, y2: TY, class: 'sc-wait' }); p.dot = el('circle', { r: 10, class: 'sc-packet' }); }
    p.think = el('line', { y1: TY, y2: TY, class: 'sc-think' });
    return p;
  });
  const flag = el('g', { class: 'sc-flag' }); el('line', { y1: TY - 30, y2: TY + 30 }, flag); const flagText = el('text', { y: TY - 44, 'text-anchor': 'end', class: 'sc-label' }, flag);
  const agent = el('g', { class: 'sc-agent' }); el('circle', { r: 34, class: 'sc-halo' }, agent); el('circle', { r: 20, class: 'sc-body' }, agent); el('circle', { r: 7, class: 'sc-core' }, agent);
  const hud = { el: root.querySelector('[data-hud-elapsed]'), wait: root.querySelector('[data-hud-wait]'), state: root.querySelector('[data-hud-state]') };
  const chapters = [...root.querySelectorAll('[data-chapter]')], ticks = [...root.querySelectorAll('[data-tick]')];

  function frame(p) {
    const ch = clamp(p) * 4, lead = smooth((ch - 3) / 0.42), s = schedule(steps, lead), g0 = s.segs[0];
    let t, reach;
    if (ch < 1) { t = lerp(0, g0.thinkEnd, smooth(ch)); reach = t; }
    else if (ch < 2) { t = g0.thinkEnd + g0.wait * (ch - 1); reach = t; }
    else if (ch < 3) { t = lerp(g0.thinkEnd + g0.wait, s.total, smooth(ch - 2)); reach = t; }
    else { const k = (ch - 3 - 0.42) / 0.58; t = k <= 0 ? s.total : s.total * clamp(k); reach = 1e9; }
    let waited = 0, waiting = null;
    s.segs.forEach((g, i) => {
      const P = parts[i], on = reach >= g.thinkStart;
      P.think.setAttribute('x1', X(g.thinkStart) + 13); P.think.setAttribute('x2', Math.max(X(g.thinkStart) + 13.5, X(Math.min(g.thinkEnd, Math.max(reach, g.thinkStart))) - 13));
      P.think.style.opacity = on ? 1 : 0;
      if (!P.wire) return;
      const gx = X(g.thinkEnd), ahead = lead > 0.5 && i > 0, far = FAR - (i % 2) * 74, sy = i === 0 ? far : lerp(far, NEAR + (i % 2) * 70, lead), seen = reach >= g.thinkEnd;
      P.wait.setAttribute('x1', gx); P.wait.setAttribute('x2', X(Math.min(g.thinkEnd + g.wait, Math.max(reach, g.thinkEnd))));
      P.wait.style.opacity = seen && g.wait > 0.02 ? 1 : 0; P.wait.classList.toggle('is-ahead', ahead);
      P.wire.setAttribute('x1', gx); P.wire.setAttribute('x2', gx); P.wire.setAttribute('y1', TY + 22); P.wire.setAttribute('y2', sy - 29);
      P.wire.style.opacity = seen ? 0.9 : 0.22; P.wire.classList.toggle('is-ahead', ahead);
      P.store.setAttribute('transform', `translate(${clamp(gx, X0 + 100, X1 - 100)} ${sy})`); P.store.classList.toggle('is-ahead', ahead); P.store.style.opacity = seen || ch >= 2 ? 1 : 0.4;
      const q = (t - g.fetchStart) / (g.fetchEnd - g.fetchStart), flying = q > 0 && q < 1 && ch < 3.999;
      P.dot.style.opacity = flying ? 1 : 0;
      if (flying) { const a = TY + 22, b = sy - 29; P.dot.setAttribute('cx', gx); P.dot.setAttribute('cy', q < 0.5 ? lerp(a, b, q * 2) : lerp(b, a, (q - 0.5) * 2)); P.dot.classList.toggle('is-ahead', t < g.thinkEnd); }
      const w = clamp((t - g.thinkEnd) / (g.wait || 1)) * g.wait; waited += reach >= 1e9 && t >= s.total ? g.wait : w;
      if (t >= g.thinkEnd && t < g.thinkEnd + g.wait && g.wait > 0.15) waiting = g;
    });
    agent.setAttribute('transform', `translate(${X(Math.min(t, s.total))} ${TY})`);
    agent.classList.toggle('is-wait', !!waiting); agent.classList.toggle('is-done', t >= s.total);
    flag.setAttribute('transform', `translate(${X(s.total)} 0)`); flag.style.opacity = ch >= 2.6 ? 1 : 0; flagText.textContent = `done ${fmt(s.total)} ${demo.unit}`;
    backLine.setAttribute('x1', X(s.total) + 12); backLine.setAttribute('x2', X(T0)); backText.setAttribute('x', (X(s.total) + X(T0)) / 2); backText.textContent = `${fmt(T0 - s.total)} ${demo.unit} back`; back.style.opacity = lead > 0.3 ? smooth((lead - 0.3) / 0.5) : 0;
    memLabel.style.opacity = 1 - lead;
    hud.el.textContent = fmt(Math.min(t, s.total)); hud.wait.textContent = fmt(waited);
    hud.state.textContent = waiting ? `waiting on ${waiting.store}` : t >= s.total ? 'done' : 'thinking'; hud.state.parentElement.dataset.s = waiting ? 'wait' : 'live';
    const idx = Math.min(3, Math.floor(ch));
    chapters.forEach((c, k) => c.classList.toggle('is-on', k === idx)); ticks.forEach((c, k) => { c.style.setProperty('--f', clamp(ch - k).toFixed(3)); });
  }

  let p = 0, target = 0, raf = 0, seen = false;
  const measure = () => { const r = root.getBoundingClientRect(), sticky = root.querySelector('.scrolly-sticky').offsetHeight, top = parseFloat(getComputedStyle(root.querySelector('.scrolly-sticky')).top) || 0; target = clamp((top - r.top) / Math.max(1, r.height - sticky)); };
  const loop = () => { raf = 0; if (reduce.matches) return; p += (target - p) * 0.16; if (Math.abs(target - p) < 0.0004) p = target; frame(p); if (seen && p !== target) raf = requestAnimationFrame(loop); };
  const kick = () => { measure(); if (!raf) raf = requestAnimationFrame(loop); };
  addEventListener('scroll', () => seen && !reduce.matches && kick(), { passive: true }); addEventListener('resize', () => !reduce.matches && kick());
  whenVisible(root, () => { seen = true; if (!reduce.matches) kick(); }, () => { seen = false; });
  ticks.forEach((tk, k) => tk.addEventListener('click', () => { const r = root.getBoundingClientRect(), sticky = root.querySelector('.scrolly-sticky').offsetHeight; scrollTo({ top: scrollY + r.top - (parseFloat(getComputedStyle(root.querySelector('.scrolly-sticky')).top) || 0) + ((k + 0.55) / 4) * (r.height - sticky), behavior: 'smooth' }); }));
  const mode = () => {
    root.classList.toggle('is-still', reduce.matches); root.classList.toggle('is-live', !reduce.matches);
    if (reduce.matches) frame(0.7499); else { p = 0; frame(0); if (seen) kick(); }
  };
  reduce.addEventListener('change', mode); mode();
}

// ---------- "while you were reading" ----------
export function initDwell(box, demo) {
  const share = schedule(demo.steps, 0).waitPct, a = box.querySelector('[data-dwell]'), b = box.querySelector('[data-dwell-wait]'), t0 = performance.now();
  const tick = () => { const s = (performance.now() - t0) / 1000; a.textContent = Math.floor(s); b.textContent = Math.floor(s * share); };
  tick(); setInterval(() => { if (!document.hidden) tick(); }, 1000);
}

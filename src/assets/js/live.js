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
// Two agents, one record. Four chapters, one thing moving at a time: A reads and keeps a copy,
// B changes the record, A writes back from its old copy (orange), the run ends "ok" with the lost change faded.
export function initScrolly(root) {
  const NS = 'http://www.w3.org/2000/svg', svg = root.querySelector('[data-scene]');
  const el = (tag, attrs = {}, parent = svg, text) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); if (text != null) n.textContent = text; parent.append(n); return n; };
  const seg = (k, a, b) => smooth((k - a) / (b - a));
  const put = (n, x, y, s = 1) => n.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})${s === 1 ? '' : ` scale(${s.toFixed(3)} 1)`}`);
  const show = (n, o, blur) => { n.style.opacity = o.toFixed(3); if (blur != null) n.style.filter = o >= 0.999 ? 'none' : `blur(${((1 - o) * blur).toFixed(1)}px)`; };
  const RX = 300, RY = 245, RW = 340, RH = 110, VX = RX + RW - 22, RowY = RY + RH - 26, DX = 30, DY = 62;
  const CX = 200, CY = 62, CW = 262, CH = 96, PX = 380;

  [110, 500].forEach((y) => el('line', { x1: 40, x2: 960, y1: y, y2: y, class: 'sc-lane' }));
  el('text', { x: 40, y: 80, class: 'sc-label' }, svg, 'agent A'); el('text', { x: 40, y: 470, class: 'sc-label' }, svg, 'agent B');
  const ag = (y) => { const g = el('g', { transform: `translate(70 ${y})` }); el('circle', { r: 26, class: 'sc-ring' }, g); el('circle', { r: 14, class: 'sc-body' }, g); return g; };
  const agA = ag(110), agB = ag(500);

  // the record: its echo layers are older copies of it, like the mark
  el('rect', { x: RX + 20, y: RY + 20, width: RW, height: RH, rx: 10, class: 'sc-echo e2' }); el('rect', { x: RX + 10, y: RY + 10, width: RW, height: RH, rx: 10, class: 'sc-echo e1' });
  const lost = el('g', { class: 'sc-lost' }); el('rect', { x: RX + DX, y: RY + DY, width: RW, height: RH, rx: 10 }, lost);
  el('text', { x: RX + DX + 22, y: RowY + DY, class: 'sc-label' }, lost, 'limit'); el('text', { x: VX + DX, y: RowY + DY, class: 'sc-val', 'text-anchor': 'end' }, lost, '500');
  const strike = el('line', { x1: 0, x2: RW - 44, y1: 0, y2: 0, class: 'sc-strike' }, lost);
  const lostLabel = el('text', { x: RX + DX, y: RY + RH + DY + 36, class: 'sc-label sc-lostlabel' }, svg, "B's change: dropped, no error");
  const rec = el('g', { class: 'sc-rec' }); el('rect', { x: RX, y: RY, width: RW, height: RH, rx: 10, class: 'sc-card' }, rec);
  el('text', { x: RX + 22, y: RY + 36, class: 'sc-title' }, rec, 'customer:acme'); const ver = el('text', { x: VX, y: RY + 36, class: 'sc-label', 'text-anchor': 'end' }, rec, 'v1');
  el('line', { x1: RX, x2: RX + RW, y1: RY + 50, y2: RY + 50, class: 'sc-rule' }, rec); el('text', { x: RX + 22, y: RowY, class: 'sc-label' }, rec, 'limit');
  const v100 = el('text', { x: VX, y: RowY, class: 'sc-val', 'text-anchor': 'end' }, rec, '100'), v500 = el('text', { x: VX, y: RowY, class: 'sc-val', 'text-anchor': 'end' }, rec, '500');
  const bTag = el('g', {}, rec); el('rect', { x: VX - 124, y: RowY - 22, width: 26, height: 26, rx: 5, class: 'sc-tag' }, bTag); el('text', { x: VX - 111, y: RowY - 3, 'text-anchor': 'middle', class: 'sc-tagt' }, bTag, 'B');
  const hot = el('rect', { x: RX, y: RY, width: RW, height: RH, rx: 10, class: 'sc-hotline' });

  // A's copy, beside A
  const copy = el('g', { class: 'sc-copy' }); el('rect', { x: CX, y: CY, width: CW, height: CH, rx: 10 }, copy);
  el('text', { x: CX + 20, y: CY + 36, class: 'sc-label' }, copy, "A's copy · v1"); const copyV = el('g', {}, copy);
  el('text', { x: CX + 20, y: CY + 76, class: 'sc-label' }, copyV, 'limit'); el('text', { x: CX + CW - 20, y: CY + 76, class: 'sc-val sc-val--s', 'text-anchor': 'end' }, copyV, '100');
  const rd = el('circle', { r: 7, class: 'sc-dot' }), wr = el('circle', { r: 8, class: 'sc-dot sc-dot--hot' });
  const wrLabel = el('text', { x: PX + 22, y: 214, class: 'sc-label sc-hotlabel' }, svg, 'write from v1');
  const chip = el('g', { class: 'sc-chip' }); el('rect', { x: -78, y: -17, width: 156, height: 34, rx: 17 }, chip); el('text', { y: 7, 'text-anchor': 'middle' }, chip, 'limit = 500');
  const log = el('g', { class: 'sc-log' }); el('circle', { cx: 54, cy: 562, r: 13 }, log); el('path', { d: 'M47.5 562.5l5 5 9-10' }, log); el('text', { x: 82, y: 569 }, log, 'run: ok · 0 errors');

  const hud = { state: root.querySelector('[data-hud-state]'), rec: root.querySelector('[data-hud-rec]') };
  const chapters = [...root.querySelectorAll('[data-chapter]')], ticks = [...root.querySelectorAll('[data-tick]')];

  function frame(p) {
    const ch = clamp(p) * 4, idx = Math.min(3, Math.floor(ch)), k = clamp(ch - idx);
    const c1 = clamp(ch), c2 = clamp(ch - 1), c3 = clamp(ch - 2), c4 = clamp(ch - 3);
    // chapter 1: a dot goes from the record to A, A's copy blurs in
    const read = seg(c1, 0, 0.5), copyIn = seg(c1, 0.45, 0.85);
    put(rd, PX, lerp(RY, CY + CH, read)); show(rd, c1 > 0 && c1 < 0.5 ? 1 : 0);
    show(copy, copyIn); put(copy, 0, (1 - copyIn) * 10); show(copyV, copyIn, 6);
    // chapter 2: B's change travels up, the record takes it
    const go = seg(c2, 0, 0.5), take = seg(c2, 0.5, 0.85);
    put(chip, lerp(150, 470, go), lerp(500, RY + RH + 18, go)); show(chip, c2 > 0 && c2 < 0.5 ? 1 : 0);
    // chapter 3: A's old copy writes back, orange; B's change is pushed behind
    const down = seg(c3, 0, 0.45), over = seg(c3, 0.45, 0.85);
    put(wr, PX, lerp(CY + CH, RY, down)); show(wr, c3 > 0 && c3 < 0.45 ? 1 : 0);
    show(wrLabel, seg(c3, 0.05, 0.4) * (1 - over), 4);
    // chapter 4: the orange goes out, the run ends ok, the strike draws
    const grey = seg(c4, 0, 0.35), ok = seg(c4, 0.3, 0.7), cross = seg(c4, 0.55, 0.9);
    const stale = ch >= 2.45 && ch < 3.35;
    show(v100, 1 - take + over); show(v500, take * (1 - over)); show(bTag, take * (1 - over));
    v100.classList.toggle('is-hot', stale); hot.style.opacity = stale ? 1 : 0;
    show(lost, over); put(lost, -(1 - over) * DX, -(1 - over) * DY);
    strike.setAttribute('transform', `translate(${RX + DX + 22} ${RowY + DY - 8}) scale(${Math.max(cross, 0.001).toFixed(3)} 1)`);
    lostLabel.style.opacity = (over * (1 - 0.55 * ok)).toFixed(3); lostLabel.style.filter = over > 0.99 ? 'none' : `blur(${((1 - over) * 5).toFixed(1)}px)`;
    show(log, ok, 6);
    ver.textContent = ch < 1.85 ? 'v1' : ch < 2.5 ? 'v2' : 'v3';
    agA.classList.toggle('is-on', (ch < 1 && c1 < 0.9) || (ch >= 2 && ch < 3)); agA.classList.toggle('is-hot', ch >= 2.0 && ch < 3.35);
    agB.classList.toggle('is-on', ch >= 1 && ch < 2);
    root.classList.toggle('is-grey', ch >= 3.35);
    const S = ch < 0.5 ? 'agent A: reading customer:acme' : ch < 1 ? 'agent A: holding a copy of v1, thinking'
      : ch < 1.5 ? 'agent B: changing customer:acme' : ch < 2 ? 'record: v2 (A still holds v1)'
      : ch < 2.45 ? 'agent A: writing back, from v1' : ch < 3 ? 'record: B\'s change overwritten'
      : ch < 3.5 ? 'agent A: run finished' : 'run: ok · 0 errors · nobody told';
    hud.state.textContent = S; hud.state.parentElement.dataset.s = ch >= 2 && ch < 3 ? 'hot' : 'live'; hud.rec.textContent = ch < 1.85 ? 'v1' : ch < 2.5 ? 'v2' : 'v3';
    chapters.forEach((c, i) => c.classList.toggle('is-on', i === idx)); ticks.forEach((c, i) => c.style.setProperty('--f', clamp(ch - i).toFixed(3)));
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
    if (reduce.matches) frame(1); else { p = 0; frame(0); if (seen) kick(); }
  };
  reduce.addEventListener('change', mode); mode();
}

// ---------- "while you were reading" ----------
export function initDwell(box, demo) {
  const share = schedule(demo.steps, 0).waitPct, a = box.querySelector('[data-dwell]'), b = box.querySelector('[data-dwell-wait]'), t0 = performance.now();
  const tick = () => { const s = (performance.now() - t0) / 1000; a.textContent = Math.floor(s); b.textContent = Math.floor(s * share); };
  tick(); setInterval(() => { if (!document.hidden) tick(); }, 1000);
}

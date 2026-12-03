// Award-site motion patterns: button magnet and text roll, line reveals, figure frames that draw themselves,
// the numbers section scrubbed by scroll, the footer wordmark rising, ticker velocity, and a nav that steps aside.
// Decoration only: with JS off or motion reduced nothing here runs and the page is complete and still.
// Everything scroll-driven lives in one gsap.context so turning motion off mid-visit reverts it in one call.
import { reduce } from './motion.js';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
gsap.registerPlugin(ScrollTrigger, SplitText);

const root = document.documentElement;
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const fine = matchMedia('(hover: hover) and (pointer: fine)');
const inAgent = (el) => el.closest('[data-agent]');

// motion tokens (CSS twins in award.css :root): arrivals expo.out, drawn lines power2.inOut, scrub none
export const M = { ease: 'expo.out', line: 'power2.inOut', fb: 0.18, ui: 0.45, moment: 0.9, chars: 0.5, lines: 0.06 };

export const LINE_SEL = '.pagehead .lede, .sec-body > p:not(.actions), .sec-head .sub';

let ctx = null, undo = [];

// ---- lines: paragraphs arrive line by line behind a mask, once (no blur) ----
function lines(pick) {
  $$(LINE_SEL).forEach((el) => {
    if (inAgent(el) || !pick(el)) return;
    let played = false, cur = null;
    // autoSplit re-splits on resize and when fonts load; once played, the new lines are simply left in place
    SplitText.create(el, { type: 'lines', mask: 'lines', aria: 'none', linesClass: 'ln', autoSplit: true, // lines are plain spans: screen readers read the paragraph and its links as usual
      onSplit(self) { cur = self; if (!played) gsap.set(self.lines, { yPercent: 105 }); } });
    ScrollTrigger.create({ trigger: el, start: 'top 85%', end: 'max', once: true, onEnter() {
      played = true;
      gsap.to(cur.lines, { yPercent: 0, duration: M.moment, ease: M.ease, stagger: M.lines, clearProps: 'transform' });
    } });
  });
}

// ---- figures: the 1px frame draws clockwise, then the content wipes in (once, on entry) ----
function figures(pick) {
  $$('[data-fig]').forEach((el) => {
    if (inAgent(el) || !pick(el)) return;
    const edge = document.createElement('i');
    edge.className = 'fe'; edge.setAttribute('aria-hidden', 'true'); edge.innerHTML = '<b></b><b></b><b></b><b></b>';
    el.append(edge);
    undo.push(() => edge.remove());
    const [t, r, b, l] = edge.children, kids = [...el.children].filter((c) => c !== edge);
    gsap.set(el, { borderColor: 'transparent', '--fa': 0 });
    gsap.set(kids, { clipPath: 'inset(0% 100% 0% 0%)' });
    gsap.set([t, b], { scaleX: 0 }); gsap.set([r, l], { scaleY: 0 });
    ScrollTrigger.create({ trigger: el, start: 'top 85%', end: 'max', once: true, onEnter() {
      gsap.timeline({ defaults: { ease: M.line }, onComplete() { gsap.set(el, { clearProps: 'borderColor,--fa' }); gsap.set(kids, { clearProps: 'clipPath' }); edge.style.display = 'none'; } })
        .to(t, { scaleX: 1, duration: 0.3 })
        .to(r, { scaleY: 1, duration: 0.2 }, '>-0.1')
        .to(b, { scaleX: 1, duration: 0.3 }, '>-0.1')
        .to(l, { scaleY: 1, duration: 0.2 }, '>-0.1')
        .to(el, { '--fa': 1, duration: 0.4, ease: 'none' }, 0.1)
        .to(kids, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.7, ease: M.ease }, 0.2); // frame draw + wipe end at 0.9s
    } });
  });
}

// ---- numbers: the counts tween once, on time, to their true values (never scrubbed); the bars scrub while the block is pinned (desktop) ----
function numbers() {
  const pin = $('.n-pin');
  if (!pin) return;
  const bars = $$('.ntrack i', pin), counts = $$('[data-count]', pin);
  const navH = parseFloat(getComputedStyle(root).getPropertyValue('--nav-h')) || 60;
  counts.forEach((el) => {
    const to = parseFloat(el.dataset.to); if (!Number.isFinite(to)) return;
    const dec = +el.dataset.dec || 0, o = { v: 0 };
    ScrollTrigger.create({ trigger: pin, start: 'top 80%', end: 'max', once: true, onEnter() {
      gsap.to(o, { v: to, duration: 1.1, ease: 'power2.out', onUpdate() { el.textContent = o.v.toFixed(dec); }, onComplete() { el.textContent = to.toFixed(dec); } });
    } });
    undo.push(() => { el.textContent = to.toFixed(dec); });
  });
  const build = (scrollTrigger) => gsap.timeline({ scrollTrigger, paused: !scrollTrigger })
    .fromTo(bars, { scaleX: 0 }, { scaleX: 1, duration: 1, ease: 'none', stagger: 0.2 }, 0);
  const mm = gsap.matchMedia();
  mm.add('(min-width: 900px) and (hover: hover) and (pointer: fine)', () => {
    if (pin.offsetHeight + navH + 40 > innerHeight) { playOnce(); return; } // does not fit under the nav: no pin
    build({ trigger: pin, start: `top top+=${navH + 16}`, end: `+=${Math.round(innerHeight * 0.8)}`, pin: true, scrub: 0.5, anticipatePin: 1, invalidateOnRefresh: true });
  });
  mm.add('(max-width: 899px), (hover: none), (pointer: coarse)', playOnce);
  function playOnce() {
    const tl = build(null).timeScale(1.4);
    ScrollTrigger.create({ trigger: pin, start: 'top 80%', end: 'max', once: true, onEnter: () => tl.play() });
  }
}

// ---- approach: one write travels agents -> Guard -> memory; a stale one stops at Guard and turns orange, then fig. 2's flagged row lights ----
function approach() {
  const flow = $('.sec--diagram [data-flow]'), chk = $('.sec--diagram .chk');
  if (!flow || inAgent(flow)) return;
  const nodes = $$('.node', flow), cards = [...nodes, ...$$('.wire', flow)];
  const pk = [0, 1].map(() => { const p = document.createElement('i'); p.className = 'pkt'; p.setAttribute('aria-hidden', 'true'); flow.append(p); return p; });
  if (chk) chk.classList.add('is-wait');
  undo.push(() => { pk.forEach((p) => p.remove()); if (chk) chk.classList.remove('is-wait'); });
  gsap.set(cards, { opacity: 0, y: 18 });
  ScrollTrigger.create({ trigger: flow, start: 'top 80%', end: 'max', once: true, onEnter() {
    const f = flow.getBoundingClientRect(), box = (el) => { const r = el.getBoundingClientRect(); return { l: r.left - f.left, t: r.top - f.top, w: r.width, h: r.height }; };
    const [a, g, m] = nodes.map(box), row = Math.abs(a.t + a.h / 2 - (g.t + g.h / 2)) < 40; // side by side (desktop) or stacked (phone)
    const out = (n) => (row ? { x: n.l + n.w, y: n.t + n.h / 2 } : { x: n.l + n.w / 2, y: n.t + n.h });
    const inn = (n) => (row ? { x: n.l, y: n.t + n.h / 2 } : { x: n.l + n.w / 2, y: n.t });
    const [p1, p2] = pk, tl = gsap.timeline({ defaults: { ease: 'power2.inOut' } });
    tl.to(cards, { opacity: 1, y: 0, duration: M.moment, ease: M.ease, stagger: M.lines, clearProps: 'transform,opacity' }, 0);
    // the write that passes: agents -> Guard -> memory
    tl.set(p1, { ...out(a), opacity: 1 }, 0.3).to(p1, { ...inn(g), duration: 0.35 }, 0.3)
      .to(p1, { opacity: 0, duration: M.fb }, '>').set(p1, out(g)).to(p1, { opacity: 1, duration: M.fb })
      .to(p1, { ...inn(m), duration: 0.35 }).to(p1, { opacity: 0, duration: M.fb });
    // the stale write: stops at Guard, turns orange, then the flagged row lights
    tl.set(p2, { ...out(a), opacity: 1 }, 0.75).to(p2, { ...inn(g), duration: 0.35 }, 0.75)
      .add(() => p2.classList.add('is-stale'))
      .add(() => chk && chk.classList.remove('is-wait'), '+=0.15')
      .to(p2, { opacity: 0, duration: M.ui }, '+=0.6');
  } });
}

// ---- next: fig. 3 plays once ("2 reads -> 1 fetch"); at rest the finished picture shows (the CSS loop is switched off in award.css) ----
function next() {
  const fig = $('.nx');
  if (!fig || inAgent(fig)) return;
  const q = (s) => $$(s, fig), chips = q('.nx-chip'), [c1, c2] = chips, merge = q('.nx-merge'), fill = q('.nx-fill, .nx-fillbar'), ans = q('.nx-ans');
  gsap.set([...chips, ...ans, ...merge, ...fill], { opacity: 0 });
  ScrollTrigger.create({ trigger: fig, start: 'top 80%', end: 'max', once: true, onEnter() {
    gsap.timeline({ delay: 0.3, defaults: { ease: 'power2.inOut' } })
      .set(chips, { opacity: 1 })
      .to(chips, { x: 138, duration: 0.5 }, 0)
      .to(c1, { y: 100, duration: 0.3 }, 0.5).to(c2, { x: 305, duration: 0.4 }, 0.5)
      .to(merge, { opacity: 1, duration: M.ui, ease: 'none' }, 0.6)
      .to(chips, { opacity: 0, duration: M.fb }, 0.85)
      .to(fill, { opacity: 1, duration: M.ui, ease: 'none' }, 0.9)
      .set(ans, { opacity: 1 }, 1.2).to(ans, { x: -125, duration: 0.5 }, 1.2).to(ans, { opacity: 0, duration: M.fb }, 1.7);
  } });
}

// ---- footer wordmark: letters rise in, staggered, scrubbed ----
function footWord() {
  const word = $('.foot-word span');
  if (!word) return;
  const split = SplitText.create(word, { type: 'chars', charsClass: 'fc', aria: 'none' });
  gsap.fromTo(split.chars, { yPercent: 55, opacity: 0 }, { yPercent: 0, opacity: 1, ease: 'none', stagger: 0.18, immediateRender: true,
    scrollTrigger: { trigger: '.foot-word', start: 'top 100%', end: 'top 68%', scrub: 0.6 } });
}

// ---- ticker: speeds up and leans with scroll velocity, then settles ----
function ticker() {
  const view = $('.ticker-view'), track = $('.ticker-track');
  if (!view || !track) return;
  const anim = track.getAnimations()[0];
  if (!anim) return;
  const p = { k: 0 };
  const apply = () => { anim.playbackRate = 1 + Math.abs(p.k) * 5; gsap.set(view, { skewX: -p.k * 4 }); };
  const to = gsap.quickTo(p, 'k', { duration: 0.7, ease: 'power3.out', onUpdate: apply });
  const settle = gsap.delayedCall(0.12, () => to(0));
  ScrollTrigger.create({ trigger: '.ticker', start: 'top bottom', end: 'bottom top', onUpdate(self) { to(clamp(self.getVelocity() / 2400, -1, 1)); settle.restart(true); } });
  undo.push(() => { anim.playbackRate = 1; gsap.set(view, { skewX: 0 }); });
}

// ---- nav: steps away on scroll down, returns on scroll up; never while a menu, the palette or chat is open or focus is inside it ----
let navOff = null;
function navHide() {
  const nav = $('.nav');
  if (!nav || navOff) return;
  let last = scrollY, tick = false;
  const open = () => $('[aria-expanded="true"]', nav) || document.querySelector('#sheet:not([hidden]), #chat-panel:not([hidden]), .pal:not([hidden])');
  const show = () => root.classList.remove('nav-away');
  const frame = () => {
    tick = false;
    const y = scrollY, d = y - last;
    if (Math.abs(d) < 6) return;
    last = y;
    if (y < 140 || d < 0 || nav.matches(':focus-within') || open()) show(); else root.classList.add('nav-away');
  };
  const onScroll = () => { if (!tick) { tick = true; requestAnimationFrame(frame); } };
  addEventListener('scroll', onScroll, { passive: true });
  nav.addEventListener('focusin', show);
  navOff = () => { removeEventListener('scroll', onScroll); nav.removeEventListener('focusin', show); show(); navOff = null; };
}

// ---- buttons: magnetic pull (primary CTAs, fine pointers, at most 6px) and a text roll ----
function buttons() {
  $$('.btn').forEach((b) => {
    if (b.dataset.rolled || b.hasAttribute('data-copy-md') || ![...b.childNodes].every((n) => n.nodeType === 3) || !b.textContent.trim()) return;
    const label = b.textContent.trim();
    b.dataset.rolled = '1';
    b.innerHTML = '<span class="btn-t"><span></span><span aria-hidden="true"></span></span>';
    b.firstChild.children[0].textContent = label; b.firstChild.children[1].textContent = label;
  });
  if (!fine.matches) return;
  $$('.btn:not(.btn--quiet):not(.btn--sm)').forEach((b) => {
    const qx = gsap.quickTo(b, 'x', { duration: 0.5, ease: 'power3.out' }), qy = gsap.quickTo(b, 'y', { duration: 0.5, ease: 'power3.out' });
    b.addEventListener('pointermove', (e) => {
      if (reduce.matches) return;
      const r = b.getBoundingClientRect();
      qx(clamp(((e.clientX - (r.left + r.width / 2)) / r.width) * 12, -6, 6)); qy(clamp(((e.clientY - (r.top + r.height / 2)) / r.height) * 12, -6, 6));
    });
    b.addEventListener('pointerleave', () => { qx(0); qy(0); });
    reduce.addEventListener('change', () => { if (reduce.matches) gsap.set(b, { x: 0, y: 0 }); });
  });
}

// the live sections below the hero change the page height after this runs, which would leave pin and scrub positions stale
let ro = null;
function watchHeight() {
  let h = document.body.offsetHeight, t = 0;
  ro = new ResizeObserver(() => { const n = document.body.offsetHeight; if (Math.abs(n - h) < 3) return; h = n; clearTimeout(t); t = setTimeout(() => ScrollTrigger.refresh(), 250); });
  ro.observe(document.body);
}
function start() {
  if (ctx) return;
  // the first screen is set up now (it must be hidden before .fx lands); the rest waits for an idle moment to keep load work small
  const top = $$('main > *').slice(0, 2); // no layout reads here: the first two blocks are the first screen
  const near = (el) => top.some((b) => b.contains(el));
  ctx = gsap.context(() => { lines(near); figures(near); });
  const later = () => { if (ctx) ctx.add(() => { lines((el) => !near(el)); figures((el) => !near(el)); approach(); next(); numbers(); footWord(); ticker(); ScrollTrigger.refresh(); }); if (ctx) { navHide(); watchHeight(); } };
  // below-the-fold setup waits for the first scroll or touch (or a few seconds) so it never competes with the first paint
  let done = false, t = 0;
  const go = () => { if (done) return; done = true; clearTimeout(t); ['scroll', 'wheel', 'touchstart', 'keydown'].forEach((e) => removeEventListener(e, go)); later(); };
  ['scroll', 'wheel', 'touchstart', 'keydown'].forEach((e) => addEventListener(e, go, { passive: true, once: true }));
  t = setTimeout(go, 4000);
}
function stop() {
  if (!ctx) return;
  ctx.revert(); ctx = null;
  undo.forEach((f) => f()); undo = [];
  if (navOff) navOff();
  if (ro) { ro.disconnect(); ro = null; }
}

export function initAward() {
  setTimeout(buttons, 3500);
  if (!reduce.matches) start();
  reduce.addEventListener('change', () => (reduce.matches ? stop() : start()));
}

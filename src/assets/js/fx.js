// Motion layer: words that arrive, scroll reveals, and everything that answers the pointer.
// It is all decoration. The page reads the same with this file missing.
const root = document.documentElement;
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
import { reduce } from './motion.js';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { initScroll } from './scroll.js';
gsap.registerPlugin(ScrollTrigger, SplitText);
const fine = matchMedia('(hover: hover) and (pointer: fine)');
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

export function countUp(el, ms = 1100) {
  const to = parseFloat(el.dataset.to), dec = +el.dataset.dec || 0;
  if (reduce.matches || !isFinite(to)) { el.textContent = to.toFixed(dec); return; }
  const t0 = performance.now();
  const step = (now) => { const k = clamp((now - t0) / ms), e = 1 - Math.pow(1 - k, 3); el.textContent = (to * e).toFixed(dec); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

function scramble(el) {
  const final = el.dataset.final || (el.dataset.final = el.textContent), glyphs = '01/\\|_-=+<>[]';
  if (reduce.matches) return;
  const t0 = performance.now(), ms = 520;
  const step = (now) => {
    const k = clamp((now - t0) / ms), keep = Math.floor(final.length * k);
    el.textContent = final.slice(0, keep) + [...final.slice(keep)].map((c) => (c === ' ' ? ' ' : glyphs[(Math.random() * glyphs.length) | 0])).join('');
    if (k < 1) requestAnimationFrame(step); else el.textContent = final;
  };
  requestAnimationFrame(step);
}

// Headings arrive letter by letter out of a sideways blur (GSAP SplitText, played once by ScrollTrigger).
// SplitText keeps the heading's accessible name (aria: "auto"). With motion reduced nothing is split, so every
// word stays in place; turning motion down mid-visit reverts the split, turning it back on splits what is left.
const HEADINGS = '.hero h1, .pagehead h1, .sec-head h2, .scrolly h2, .cta h2, .doc h1';
const splits = new Map();
function splitHeadings() {
  $$(HEADINGS).forEach((el) => {
    if (splits.has(el) || el.closest('[data-agent]')) return;
    const hero = el.matches('.hero h1'), blur = hero ? 22 : 14, side = hero ? '-.7em' : '-.45em';
    const split = SplitText.create(el, { type: 'words,chars', aria: 'auto', wordsClass: 'w', charsClass: 'c' });
    const chars = split.chars;
    gsap.set(chars, { opacity: 0, filter: `blur(${blur}px)`, x: side, yPercent: 18, skewX: -8, transformOrigin: '0 100%' });
    let tween = null;
    const play = () => { if (!tween) tween = gsap.to(chars, { opacity: 1, filter: 'blur(0px)', x: 0, yPercent: 0, skewX: 0, duration: 1.1, ease: 'expo.out', stagger: { amount: Math.min(0.9, chars.length * (hero ? 0.03 : 0.02)) }, clearProps: 'transform,filter,opacity' }); };
    const st = ScrollTrigger.create({ trigger: el, start: 'top 90%', end: 'max', once: true, onEnter: play });
    splits.set(el, { split, st, stop: () => tween && tween.kill() });
  });
}
function revertHeadings() { splits.forEach(({ split, st, stop }) => { stop(); st.kill(); split.revert(); }); splits.clear(); }

// Background art drifts a few percent against the scroll (transform only; the image is taller than its box to cover it).
let artCtx = null;
function parallax() {
  const imgs = $$('.art img');
  if (artCtx || reduce.matches || !imgs.length) return;
  artCtx = gsap.context(() => imgs.forEach((img) => gsap.fromTo(img, { yPercent: -3.5 }, { yPercent: 3.5, ease: 'none', scrollTrigger: { trigger: img.closest('section'), start: 'top bottom', end: 'bottom top', scrub: true } })));
}
function unparallax() { if (artCtx) artCtx.revert(); artCtx = null; }

// Dot grid behind the hero. Dots near the pointer light up and lean away from it.
function grid(canvas) {
  const ctx = canvas.getContext('2d'), GAP = 44;
  let w = 0, h = 0, dpr = 1, mx = -9999, my = -9999, tx = -9999, ty = -9999, raf = 0, seen = true, col = {};
  const read = () => { const cs = getComputedStyle(root); col = { fg: cs.getPropertyValue('--muted').trim(), ac: (cs.getPropertyValue('--spot') || cs.getPropertyValue('--accent')).trim() }; };
  const size = () => { const r = canvas.getBoundingClientRect(); dpr = Math.min(window.devicePixelRatio || 1, 2); w = r.width; h = r.height; canvas.width = w * dpr; canvas.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
  const draw = (now) => {
    raf = 0; mx += (tx - mx) * 0.14; my += (ty - my) * 0.14;
    ctx.clearRect(0, 0, w, h);
    for (let y = GAP / 2; y < h; y += GAP) for (let x = GAP / 2; x < w; x += GAP) {
      const dx = x - mx, dy = y - my, d = Math.hypot(dx, dy), k = clamp(1 - d / 240), kk = k * k;
      const push = kk * 11, px = d ? x + (dx / d) * push : x, py = d ? y + (dy / d) * push : y, r = 1 + kk * 2.1;
      ctx.globalAlpha = 0.13 + kk * 0.7; ctx.fillStyle = kk > 0.02 ? col.ac : col.fg;
      ctx.beginPath(); ctx.arc(px, py, r, 0, 6.2832); ctx.fill();
    }
    // the grid holds still; it only redraws while the pointer is moving across it
    if (seen && !document.hidden && !reduce.matches && Math.abs(tx - mx) + Math.abs(ty - my) > 0.4) raf = requestAnimationFrame(draw);
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(draw); };
  read(); size(); kick();
  new ResizeObserver(() => { size(); kick(); }).observe(canvas);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) kick(); }).observe(canvas);
  document.addEventListener('baid:theme', () => { read(); kick(); });
  document.addEventListener('visibilitychange', kick);
  if (fine.matches) {
    const host = canvas.parentElement;
    host.addEventListener('pointermove', (e) => { const r = canvas.getBoundingClientRect(); tx = e.clientX - r.left; ty = e.clientY - r.top; kick(); });
    host.addEventListener('pointerleave', () => { tx = ty = mx = my = -9999; kick(); });
  }
}

// Everything that follows the mouse: a soft light on the page, a ring on the cursor,
// cards that tilt, headline letters that lift, echo layers that lean away.
function pointer() {
  const aura = document.createElement('div'), ring = document.createElement('div');
  aura.className = 'aura'; ring.className = 'cursor'; aura.setAttribute('aria-hidden', 'true'); ring.setAttribute('aria-hidden', 'true');
  ring.innerHTML = '<span class="cursor-ring"><i></i></span>'; const hoop = ring.firstChild;
  document.body.append(aura, ring);
  let x = innerWidth / 2, y = innerHeight / 3, ax = x, ay = y, rx = x, ry = y, raf = 0, live = false;
  const followers = $$('[data-follow]'), letters = $$('.hero h1 .c');
  let rects = [];
  // the lit patch of the background field: only this small element moves, and its tiles are
  // shifted back by the same amount so the marks stay put on the page
  const lit = document.querySelector('.field-lit'), litTiles = lit && lit.firstElementChild, R = 210;
  const litField = () => {
    if (!lit) return; const ox = Math.round(x - R), oy = Math.round(y + scrollY - R);
    lit.style.transform = `translate3d(${ox}px, ${oy}px, 0)`;
    litTiles.style.webkitMaskPosition = litTiles.style.maskPosition = `${-ox}px ${-oy}px, ${12 - ox}px ${12 - oy}px`;
  };
  addEventListener('scroll', () => { if (live) litField(); }, { passive: true });
  const measure = () => { rects = letters.map((c) => { const r = c.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2 + scrollY]; }); };
  const loop = () => {
    raf = 0;
    ax += (x - ax) * 0.07; ay += (y - ay) * 0.07; rx += (x - rx) * 0.22; ry += (y - ry) * 0.22;
    aura.style.transform = `translate3d(${ax}px, ${ay}px, 0)`; ring.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
    // the ring stretches along its direction of travel and settles back when it catches up
    const vx = x - rx, vy = y - ry, sp = clamp(Math.hypot(vx, vy) / 110, 0, 0.6);
    hoop.style.transform = sp > 0.01 ? `rotate(${Math.atan2(vy, vx).toFixed(3)}rad) scale(${(1 + sp).toFixed(3)}, ${(1 - sp * 0.42).toFixed(3)})` : '';
    if (Math.abs(x - ax) + Math.abs(y - ay) + Math.abs(x - rx) + Math.abs(y - ry) > 0.3) raf = requestAnimationFrame(loop);
  };
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    x = e.clientX; y = e.clientY; litField();
    if (!live) { live = true; root.classList.add('has-pointer'); measure(); }
    if (!raf) raf = requestAnimationFrame(loop);
    const t = e.target.closest ? e.target : null;
    const hot = t && t.closest('a, button, summary, input, [role="tab"], label');
    const stage = t && t.closest('[data-stage]');
    ring.classList.toggle('is-hot', !!hot && !stage); ring.classList.toggle('is-drag', !!stage);
    // spotlight inside cards
    const card = t && t.closest('.spot');
    if (card) { const r = card.getBoundingClientRect(); card.style.setProperty('--mx', `${x - r.left}px`); card.style.setProperty('--my', `${y - r.top}px`); }
    // echo layers and the footer wordmark lean away from the pointer, as if it were the light
    followers.forEach((el) => {
      const r = el.getBoundingClientRect(); if (r.bottom < -200 || r.top > innerHeight + 200) return;
      el.style.setProperty('--px', clamp((x - (r.left + r.width / 2)) / (innerWidth / 2), -1, 1).toFixed(3));
      el.style.setProperty('--py', clamp((y - (r.top + r.height / 2)) / (innerHeight / 2), -1, 1).toFixed(3));
    });
    // headline letters lift as the pointer passes
    if (rects.length && scrollY < innerHeight && !reduce.matches) letters.forEach((c, i) => {
      const k = clamp(1 - Math.hypot(x - rects[i][0], y + scrollY - rects[i][1]) / 170);
      c.style.transform = k > 0.01 ? `translateY(${(-k * k * 9).toFixed(2)}px)` : '';
    });
  }, { passive: true });
  document.addEventListener('pointerleave', () => { live = false; root.classList.remove('has-pointer'); letters.forEach((c) => { c.style.transform = ''; c.style.color = ''; }); });
  addEventListener('resize', measure); document.fonts.ready.then(measure); setTimeout(measure, 1600);
  document.addEventListener('pointerdown', () => ring.classList.add('is-down')); document.addEventListener('pointerup', () => ring.classList.remove('is-down'));

  // turning motion down mid-visit lets go of anything the pointer had moved
  reduce.addEventListener('change', () => { if (reduce.matches) $$('.node, .plan, .member, .story, .codetabs, .btn, .hero h1 .c').forEach((el) => { el.style.transform = ''; }); });
  // cards tilt toward the pointer
  $$('.node, .plan, .member, .story, .codetabs').forEach((card) => {
    card.addEventListener('pointermove', (e) => { if (reduce.matches) return; const r = card.getBoundingClientRect(), u = (e.clientX - r.left) / r.width - 0.5, v = (e.clientY - r.top) / r.height - 0.5; card.style.transform = `perspective(1000px) rotateX(${(-v * 1.8).toFixed(2)}deg) rotateY(${(u * 2.2).toFixed(2)}deg)`; });
    card.addEventListener('pointerleave', () => { card.style.transform = ''; });
  });
  // buttons lean toward the pointer
  $$('.btn:not(.btn--sm)').forEach((b) => {
    b.addEventListener('pointermove', (e) => { if (reduce.matches) return; const r = b.getBoundingClientRect(); b.style.transform = `translate(${((e.clientX - r.left) / r.width - 0.5) * 5}px, ${((e.clientY - r.top) / r.height - 0.5) * 4}px)`; });
    b.addEventListener('pointerleave', () => { b.style.transform = ''; });
  });
}

export function initFx() {
  initScroll();
  if (!reduce.matches) { splitHeadings(); parallax(); }
  reduce.addEventListener('change', () => { if (reduce.matches) { revertHeadings(); unparallax(); } else { splitHeadings(); parallax(); } });

  // reveal on scroll, staggered inside each group
  const groups = ['.hero-copy > *', '.fig-wrap', '.pagehead .wrap > *', '.sec-head', '.sec-body > p', '.sec-body > .actions', '.steps > li', '.points > li', '.log > li', '.qa', '.qa-ask', '.stat', '.nfig', '.node', '.wire', '.member', '.road > li', '.console', '.codetabs', '.story-panels', '.fit-col', '.cta > *', '.cta-mark', '.ticker-in', '.foot-word', '.foot-mission', '.foot-dwell', '.foot-grid > *', '.plan', '.doc > *', '.doc-aside', '.scrolly-copy > header', '.chapters', '.scrolly-stage'];
  $$(groups.join(',')).forEach((el) => {
    if (el.closest('[data-agent]')) return;
    el.setAttribute('data-reveal', ''); el.style.setProperty('--i', Math.min([...el.parentElement.children].indexOf(el), 7));
  });
  root.classList.add('fx');
  const io = new IntersectionObserver((ents) => ents.forEach((e) => {
    if (!e.isIntersecting) return;
    io.unobserve(e.target); void getComputedStyle(e.target).opacity; // commit the hidden state first, so the arrival always animates
    e.target.classList.add('in');
    // once it has arrived, hand the element back so hover motion is not slowed by the reveal transition
    setTimeout(() => e.target.removeAttribute('data-reveal'), 1700 + (parseFloat(e.target.style.getPropertyValue('--i')) || 0) * 90);
    $$('[data-count]', e.target).forEach((n) => countUp(n));
    $$('[data-scramble]', e.target).forEach(scramble);
  }), { rootMargin: '0px 0px -6% 0px', threshold: 0.05 });
  // two frames, so the hidden state is painted before anything is revealed
  requestAnimationFrame(() => requestAnimationFrame(() => $$('[data-reveal]').forEach((el) => io.observe(el))));
  const lines = new IntersectionObserver((ents) => ents.forEach((e) => { if (e.isIntersecting) { lines.unobserve(e.target); e.target.classList.add('is-seen'); } }), { rootMargin: '0px 0px -10% 0px' });
  $$('.sec, .scrolly, .ticker').forEach((s) => lines.observe(s));

  // scroll progress under the nav
  let ticking = false;
  const onScroll = () => { if (ticking) return; ticking = true; requestAnimationFrame(() => { ticking = false; const max = document.documentElement.scrollHeight - innerHeight; root.style.setProperty('--scroll', max > 0 ? (scrollY / max).toFixed(4) : 0); root.style.setProperty('--sy', Math.min(scrollY, 1400).toFixed(0)); }); };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  if (fine.matches) pointer();
  const g = document.querySelector('[data-grid]');
  if (g) grid(g);
}

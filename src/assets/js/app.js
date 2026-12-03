// Theme, Human/Agent view, motion switch, copy buttons, waitlist form, command menu. The figure loads separately.
import { reduce, setReduce } from './motion.js';
import { playIntro } from './intro.js';
const introOpen = playIntro();
const root = document.documentElement;
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode: the choice lasts for this page only */ } },
};
const site = JSON.parse(document.getElementById('site-data').textContent);
const pageMd = document.getElementById('page-md').textContent;
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];

// ---- theme ----
function setTheme(t) {
  root.dataset.theme = t; store.set('baid-theme', t);
  $('meta[name="theme-color"]').content = t === 'light' ? '#F2EDE4' : '#0A0A0B';
  $('link[rel="icon"]').href = t === 'light' ? '/assets/brand/baid-icon-cream.svg' : '/favicon.svg';
  document.dispatchEvent(new CustomEvent('baid:theme', { detail: t }));
}
const toggleTheme = () => setTheme(root.dataset.theme === 'light' ? 'dark' : 'light');
$$('[data-theme-toggle]').forEach((b) => b.addEventListener('click', toggleTheme));
if (root.dataset.theme === 'light') setTheme('light');

// ---- Human / Agent view (the Agent view is this page's own Markdown) ----
$('[data-agent-md]').textContent = pageMd;
function setView(v, { scroll = true } = {}) {
  if (v === 'agent') root.dataset.view = 'agent'; else delete root.dataset.view;
  store.set('baid-view', v);
  $$('[data-view-btn]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.viewBtn === v)));
  if (scroll) window.scrollTo({ top: 0, behavior: 'instant' });
  document.dispatchEvent(new CustomEvent('baid:view', { detail: v }));
}
const currentView = () => (root.dataset.view === 'agent' ? 'agent' : 'human');
$$('[data-view-btn]').forEach((b) => b.addEventListener('click', () => setView(b.dataset.viewBtn)));
setView(currentView(), { scroll: false });
// A link to a section of the designed page switches back to it.
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href*="#"]');
  if (a && currentView() === 'agent' && a.origin === location.origin && a.hash && !a.closest('[data-agent]')) setView('human', { scroll: false });
});

// ---- copy ----
async function copy(text, btn) {
  let ok = true;
  try { await navigator.clipboard.writeText(text); } catch {
    const t = Object.assign(document.createElement('textarea'), { value: text });
    t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select();
    ok = document.execCommand('copy'); document.body.removeChild(t);
  }
  if (!btn) return ok;
  const was = btn.dataset.label || (btn.dataset.label = btn.textContent);
  btn.textContent = ok ? 'Copied' : 'Press Ctrl+C';
  clearTimeout(btn._t); btn._t = setTimeout(() => { btn.textContent = was; }, 1600);
  return ok;
}
$$('[data-copy]').forEach((b) => b.addEventListener('click', () => copy($('code', b.closest('.code')).textContent, b)));
$$('[data-copy-md]').forEach((b) => b.addEventListener('click', () => copy(pageMd, b)));

// ---- waitlist ----
$$('[data-waitlist]').forEach((form) => {
  const msg = $('.wl-msg', form), input = $('input[type="email"]', form), btn = $('button', form);
  const say = (text, cls) => { msg.textContent = text; msg.className = 'wl-msg mono ' + (cls || ''); };
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = input.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { say('That does not look like an email address.', 'is-err'); input.focus(); return; }
    btn.disabled = true; say('Sending…');
    try {
      const r = await fetch(form.action, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ email, submitted_by: 'human', company_site: form.company_site.value }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) throw new Error(j.error || 'Something went wrong.');
      form.classList.add('is-done'); say('You are on the list. We will write when there is something to run.', 'is-ok');
    } catch (err) { btn.disabled = false; say(/try again/i.test(err.message) ? err.message : `${err.message} Please try again.`, 'is-err'); }
  });
});
{ // result of a plain form post (JavaScript was off when it was sent): shown once, then the URL is cleaned
  const q = new URLSearchParams(location.search), ok = q.has('joined'), bad = q.has('join_error');
  const m = (ok || bad) && ($('#waitlist .wl-msg') || $('.wl-msg'));
  if (m) { m.textContent = ok ? 'Thanks. Your email is on the list.' : 'That did not go through. Please try again.'; m.classList.add(ok ? 'is-ok' : 'is-err'); }
  if (ok || bad) history.replaceState(null, '', location.pathname + location.hash);
}

// ---- command menu (Cmd/Ctrl + K), loaded on first use ----
const mac = /Mac|iPhone|iPad/.test(navigator.platform);
$$('[data-mod]').forEach((el) => { el.textContent = mac ? '⌘' : 'Ctrl'; });
async function openPalette() {
  const { open } = await import('./palette.js');
  const agent = currentView() === 'agent';
  open([
    ...site.nav.map((n) => ({
      label: n.label, hint: /^https?:/.test(n.href) ? 'opens site' : n.href,
      run: () => { if (currentView() === 'agent' && n.href.includes('#')) setView('human', { scroll: false }); location.href = n.href; },
    })),
    { label: agent ? 'Read as a human' : 'Read as an agent (Markdown)', hint: 'view', run: () => setView(agent ? 'human' : 'agent') },
    { label: 'Copy this page for your agent', hint: site.md, run: () => copy(pageMd) },
    { label: root.dataset.theme === 'light' ? 'Switch to ink theme' : 'Switch to cream theme', hint: 'theme', run: toggleTheme },
    { label: reduce.matches ? 'Turn animation back on' : 'Reduce motion', hint: 'motion', run: toggleMotion },
  ]);
}
$$('[data-palette-open]').forEach((b) => b.addEventListener('click', openPalette));
document.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); openPalette(); }
});

// ---- scroll state: nav shadow, and the Human / Agent dock that appears once you scroll ----
let scrollTick = false;
const onScroll = () => { if (scrollTick) return; scrollTick = true; requestAnimationFrame(() => { scrollTick = false; root.classList.toggle('is-scrolled', scrollY > 8); root.classList.toggle('is-deep', scrollY > 280); }); };
addEventListener('scroll', onScroll, { passive: true }); onScroll();

// ---- nav: resources menu, mobile sheet, chat launcher ----
function popover(btn, panel, { onOpen } = {}) {
  const set = (open) => { btn.setAttribute('aria-expanded', String(open)); panel.hidden = !open; if (open && onOpen) onOpen(); };
  btn.addEventListener('click', (e) => { e.stopPropagation(); set(panel.hidden); });
  document.addEventListener('click', (e) => { if (!panel.hidden && !panel.contains(e.target) && !btn.contains(e.target)) set(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) { set(false); btn.focus(); } });
  panel.addEventListener('click', (e) => { if (e.target.closest('a')) set(false); });
  return set;
}
$$('[data-menu]').forEach((m) => {
  const btn = $('button', m), panel = $('.menu-panel', m), set = popover(btn, panel);
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) { let t; m.addEventListener('pointerenter', () => { clearTimeout(t); set(true); }); m.addEventListener('pointerleave', () => { t = setTimeout(() => set(false), 160); }); }
});
const sheetBtn = $('[data-sheet-open]'), sheet = $('#sheet');
if (sheetBtn && sheet) popover(sheetBtn, sheet, { onOpen: () => { const a = $('a', sheet); if (a) a.focus({ preventScroll: true }); } });
const chatBtn = $('[data-chat-toggle]'), chatPanel = $('#chat-panel');
if (chatBtn && chatPanel) { const set = popover(chatBtn, chatPanel); $$('[data-chat-open]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); set(true); chatBtn.focus(); })); }

// ---- motion switch: animation plays for everyone unless this is pressed (see motion.js) ----
const motionBtns = $$('[data-motion-toggle]');
const syncMotion = () => motionBtns.forEach((b) => b.setAttribute('aria-pressed', String(reduce.matches)));
const toggleMotion = () => { setReduce(!reduce.matches); syncMotion(); };
motionBtns.forEach((b) => b.addEventListener('click', toggleMotion)); syncMotion();

// ---- motion and the live pieces (decoration: the page is complete without them) ----
import('./fx.js').then(({ initFx }) => introOpen.then(initFx)).catch((e) => console.warn('motion layer unavailable', e));
// The live pieces are below the hero: start them when the browser is idle, or sooner when one is about to scroll into view.
const liveSel = '[data-scrolly],[data-story-tabs],[data-codetabs],[data-dwell-box]';
let liveStarted = false;
const startLive = () => {
  if (liveStarted) return; liveStarted = true;
  import('./live.js').then((L) => {
    const run = (sel, fn) => { const el = $(sel); if (el) try { fn(el); } catch (e) { console.warn(sel, e); } };
    run('[data-scrolly]', (el) => L.initScrolly(el, site.demo));
    run('[data-story-tabs]', (el) => L.initStories(el, $('[data-stories]')));
    run('[data-codetabs]', (el) => L.initCodeTabs(el, copy));
    run('[data-dwell-box]', (el) => L.initDwell(el, site.demo));
  }).catch((e) => console.warn('live pieces unavailable', e));
};
if ($(liveSel)) {
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); startLive(); } }, { rootMargin: '800px 0px' }) : null;
  if (io) document.querySelectorAll(liveSel).forEach((el) => io.observe(el));
  if ('requestIdleCallback' in window) requestIdleCallback(startLive, { timeout: 2500 }); else setTimeout(startLive, 1200);
}

// ---- the figure ----
if ($('[data-demo]')) import('./demo.js').then((m) => m.init($('[data-demo]'), site.demo));

// ---- the 3D mark closing the home page: fetched once the waitlist is within 600px (mark.js decides if it runs) ----
const glMark = $('[data-mark]');
if (glMark && 'IntersectionObserver' in window) {
  const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); import('./mark.js').then((m) => m.init(glMark)).catch((e) => console.warn('3D mark unavailable', e)); } }, { rootMargin: '600px 0px' });
  io.observe(glMark);
}

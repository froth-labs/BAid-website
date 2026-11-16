// Opening curtain (markup: introCurtain in templates.mjs, styles: end of fx.css).
// The <head> script decides whether it shows: once per visit (tab session), not when the
// URL has a #section, not in the Agent view, never with motion reduced; ?intro forces it.
// It plays as soon as the fonts are in, and a click or any key skips it.
const root = document.documentElement;

// Resolves when the page should start arriving: as the two halves part, or at once if there is no intro.
export function playIntro() {
  const el = document.querySelector('[data-intro]');
  if (!el || !root.classList.contains('intro')) { if (el) el.remove(); root.classList.remove('intro'); return Promise.resolve(); }
  try { sessionStorage.setItem('baid-intro', '1'); } catch { /* private mode: it may play again */ }
  return new Promise((open) => {
    const stop = new AbortController();
    let done = false;
    const finish = () => { if (done) return; done = true; stop.abort(); root.classList.remove('intro', 'intro-go', 'intro-skip'); el.remove(); open(); };
    if (performance.now() > 3200) { finish(); return; } // the CSS fallback is about to let go anyway
    const skip = () => { root.classList.add('intro-skip'); open(); setTimeout(finish, 260); };
    el.addEventListener('pointerdown', skip, { signal: stop.signal });
    addEventListener('keydown', skip, { signal: stop.signal });
    Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 900))]).then(() => {
      if (done) return;
      root.classList.add('intro-go');
      setTimeout(open, 820); // the hero starts arriving as the halves part
      el.querySelector('.intro-half--b').addEventListener('animationend', finish, { signal: stop.signal });
      setTimeout(finish, 2600);
    });
  });
}

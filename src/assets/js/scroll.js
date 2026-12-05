// Smooth scroll (Lenis) on desktop pointer devices, driven by GSAP's ticker so ScrollTrigger stays in step.
// Off when motion is reduced (toggled live), on touch devices, and under automation, so screenshots are deterministic.
// Keyboard scrolling, focus scrolling and links activated from the keyboard stay native; Lenis follows the native scroll.
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { reduce } from './motion.js';

const fine = matchMedia('(hover: hover) and (pointer: fine)');
const root = document.documentElement;
let lenis = null;
const tick = (t) => lenis && lenis.raf(t * 1000);
const sync = () => ScrollTrigger.update();

// A mouse click on an in-page link glides to its target, below the sticky nav (scroll-padding-top).
function onClick(e) {
  if (!lenis || e.defaultPrevented || e.button || e.detail === 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.target.closest && e.target.closest('a[href*="#"]');
  if (!a || a.target || a.origin !== location.origin || a.pathname !== location.pathname || a.hash.length < 2) return;
  let el = null;
  try { el = document.getElementById(decodeURIComponent(a.hash.slice(1))); } catch { /* bad escape: let the browser handle it */ }
  if (!el) return;
  e.preventDefault();
  lenis.scrollTo(el, { offset: -(parseFloat(getComputedStyle(root).scrollPaddingTop) || 0) });
  history.pushState(null, '', a.hash);
}

function start() {
  if (lenis || reduce.matches || !fine.matches || navigator.webdriver) return;
  lenis = new Lenis({ autoRaf: false, duration: 1.1, allowNestedScroll: true, respectReducedMotion: false }); // owner: the OS setting must not change the site; the footer switch is the opt-out
  lenis.on('scroll', sync);
  gsap.ticker.add(tick, false, true); // first on the ticker, so everything drawn after it (ripple.js) sees this frame's scroll
  gsap.ticker.lagSmoothing(0);
  document.addEventListener('click', onClick);
}
function stop() {
  if (!lenis) return;
  document.removeEventListener('click', onClick);
  gsap.ticker.remove(tick);
  gsap.ticker.lagSmoothing(500, 33);
  lenis.destroy();
  lenis = null;
}

export function initScroll() {
  start();
  reduce.addEventListener('change', () => (reduce.matches ? stop() : start()));
}

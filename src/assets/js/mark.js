// The 3D mark: the home page's closing gesture, over the waitlist's SVG mark. As the section scrolls in,
// the echo layers slide from behind the mark to ahead of it; at the end the mark flashes the signal colour
// once (a refused write) and settles; a fine pointer tilts it a little. It renders on demand only (scroll,
// pointer, theme, resize), never while off screen or in a hidden tab. The SVG stays as the fallback: with
// motion reduced, in the Agent view, without WebGL and under automation (add ?gl to the URL to see it there).
import { reduce } from './motion.js';

const TILT = (6 * Math.PI) / 180, FLASH_MS = 900;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const fine = matchMedia('(hover: hover) and (pointer: fine)');

function webgl() { // probe on a throwaway canvas, so a browser without WebGL never downloads three.js
  try { const gl = document.createElement('canvas').getContext('webgl2'); gl?.getExtension('WEBGL_lose_context')?.loseContext(); return !!gl; } catch { return false; }
}

export async function init(box) {
  if (reduce.matches || document.documentElement.dataset.view === 'agent' || (navigator.webdriver && !/[?&]gl\b/.test(location.search)) || !webgl()) return;
  const { createMark } = await import(box.dataset.mark);
  // probe, context, shaders and first frame each run in their own task, so none of them holds up scrolling
  const task = () => new Promise((r) => setTimeout(r, 0));
  await task();
  const canvas = document.createElement('canvas');
  canvas.className = 'cta-gl';
  box.append(canvas);
  let m;
  try { m = createMark(canvas); } catch (e) { canvas.remove(); throw e; }
  await m.compile().catch(() => {}); // a failed async compile only means the first frame compiles them
  await task();

  const s = { lead: 0, pos: 0, live: 0, ahead: 0, done: true, tint: 0, tiltX: 0, tiltY: 0 }, aim = { x: 0, y: 0 };
  let raf = 0, seen = false, flashAt = 0;
  const ask = () => { if (m && !raf && seen && !document.hidden && !reduce.matches) raf = requestAnimationFrame(frame); };
  function frame(now) {
    raf = 0;
    const r = box.getBoundingClientRect();
    // 0 when the mark's top meets the bottom of the screen, 1 when its middle reaches the middle (scrubbed both ways)
    s.lead = clamp((innerHeight - r.top) / ((innerHeight + r.height) / 2));
    if (s.lead === 1 && !flashAt) flashAt = now;
    const f = flashAt ? clamp((now - flashAt) / FLASH_MS) : 1;
    s.tint = Math.sin(Math.PI * f) * 0.9;
    s.tiltX += (aim.y - s.tiltX) * 0.12; s.tiltY += (aim.x - s.tiltY) * 0.12;
    m.render(s);
    box.classList.add('is-gl'); // the SVG fades only once a frame is on the canvas
    if (f < 1 || Math.abs(aim.x - s.tiltY) + Math.abs(aim.y - s.tiltX) > 1e-4) ask();
  }

  new IntersectionObserver(([e]) => { seen = e.isIntersecting; ask(); }).observe(box);
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', () => { if (m) { m.resize(); ask(); } });
  document.addEventListener('visibilitychange', ask);
  document.addEventListener('baid:theme', () => { if (m) { m.readColors(); ask(); } });
  reduce.addEventListener('change', () => { if (reduce.matches) box.classList.remove('is-gl'); else ask(); });
  if (fine.matches) addEventListener('pointermove', (e) => {
    if (!seen) return;
    const r = box.getBoundingClientRect();
    aim.x = clamp((e.clientX - (r.left + r.width / 2)) / (innerWidth / 2), -1, 1) * TILT; // the face turns toward the pointer
    aim.y = clamp((e.clientY - (r.top + r.height / 2)) / (innerHeight / 2), -1, 1) * TILT;
    ask();
  }, { passive: true });
  // shortcut: a page restored from the back/forward cache keeps the SVG mark; re-create the canvas on pageshow if that matters
  addEventListener('pagehide', () => { cancelAnimationFrame(raf); raf = 0; box.classList.remove('is-gl'); m.dispose(); m = null; canvas.remove(); }, { once: true });
}

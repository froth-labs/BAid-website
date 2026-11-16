// The site's own motion switch. Animation plays for everyone by default, whatever the
// operating system's "reduce motion" setting says; the "Reduce motion" button in the dock
// turns it down, and the choice is remembered on this device.
// `reduce` mirrors a MediaQueryList (`.matches`, `addEventListener('change', fn)`) so the
// modules that used matchMedia('(prefers-reduced-motion: reduce)') read it the same way.
// The <head> script in templates.mjs sets the class before first paint, so CSS can key off
// `html.reduce-motion` with no flash of motion.
const root = document.documentElement;
const KEY = 'baid-motion';
const listeners = new Set();

export const reduce = {
  get matches() { return root.classList.contains('reduce-motion'); },
  addEventListener(type, fn) { if (type === 'change') listeners.add(fn); },
  removeEventListener(type, fn) { listeners.delete(fn); },
};

export function setReduce(on) {
  on = !!on;
  if (on === reduce.matches) return;
  root.classList.toggle('reduce-motion', on);
  try { if (on) localStorage.setItem(KEY, 'reduce'); else localStorage.removeItem(KEY); } catch { /* private mode: lasts for this page only */ }
  listeners.forEach((fn) => fn({ matches: on }));
}

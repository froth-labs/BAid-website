// Shared by the build script (static first paint, text equivalent) and the browser (live figure).
// lead: 0 = memory behind the agent, 1 = memory ahead of the agent.
export function schedule(steps, lead) {
  let t = 0, wait = 0, think = 0;
  const segs = steps.map((s, i) => {
    const thinkStart = t, thinkEnd = t + s.think, has = s.wait > 0;
    const w = has ? s.wait + (s.waitAhead - s.wait) * lead : 0;
    const fetchEnd = thinkEnd + w;
    t = fetchEnd; wait += w; think += s.think;
    return { i, thinkStart, thinkEnd, wait: w, store: s.store, fetchStart: has ? Math.max(fetchEnd - s.wait, thinkStart) : null, fetchEnd: has ? fetchEnd : null };
  });
  return { segs, total: t, wait, think, waitPct: t ? wait / t : 0 };
}
export const fmt = (n) => n.toFixed(1);
export const pct = (n) => Math.round(n * 100) + '%';
const smooth = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
// Echo layer k (1 or 2) crosses from behind the mark (0) to ahead of it (1); layer 1 goes first.
export const layerEase = (lead, k) => smooth(lead * 1.25 - (k - 1) * 0.25);
export const ECHO_STEP = 36;

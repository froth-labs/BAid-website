// Shared by the build (static SVG mark) and the browser (the 3D mark and Figure 1).
const smooth = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
// Echo layer k (1 or 2) crosses from behind the mark (0) to ahead of it (1); layer 1 goes first.
export const layerEase = (lead, k) => smooth(lead * 1.25 - (k - 1) * 0.25);
export const ECHO_STEP = 36;

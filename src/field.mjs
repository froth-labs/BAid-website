// The background field: two tiles of small technical marks ( . - + / # ), written as SVG
// at build time. They are used as CSS masks, so the colour comes from the theme
// (var(--muted) at rest, var(--accent) under the cursor) and the SVG holds only shape and strength.
//
// Tile A is a density map: a smooth, tileable noise picks a glyph per 24px cell, so the
// marks gather in loose clusters instead of a flat wallpaper. Tile B is a sparse set of
// larger registration crosses. The two tiles have different sizes (336px and 456px), so
// together they only repeat every 6384px and the pattern never reads as a grid of stamps.

const CELL = 24;

function rng(seed) { // mulberry32: same field on every build
  return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// sum of sines with whole-number frequencies over the tile: smooth, and seamless at the edges
function noise(n, rand) {
  const waves = Array.from({ length: 5 }, (_, i) => ({ fx: 1 + Math.floor(rand() * (2 + i)), fy: 1 + Math.floor(rand() * (2 + i)), p: rand() * Math.PI * 2, a: 1 / (1 + i * 0.6) }));
  const norm = waves.reduce((s, w) => s + w.a, 0);
  return (cx, cy) => 0.5 + 0.5 * waves.reduce((s, w) => s + w.a * Math.sin((2 * Math.PI * (w.fx * cx + w.fy * cy)) / n + w.p), 0) / norm;
}

const r = (v) => +v.toFixed(2);
const glyph = {
  dot: (x, y, o) => `<circle cx="${x}" cy="${y}" r="1.1" fill-opacity="${o}"/>`,
  dash: (x, y, o) => `<path d="M${x - 4} ${y}h8" stroke-opacity="${o}"/>`,
  plus: (x, y, o) => `<path d="M${x - 4} ${y}h8M${x} ${y - 4}v8" stroke-opacity="${o}"/>`,
  slash: (x, y, o) => `<path d="M${x - 3} ${y + 4}l6 -8" stroke-opacity="${o}"/>`,
  hash: (x, y, o) => `<path d="M${x - 2} ${y - 5}v10M${x + 2} ${y - 5}v10M${x - 5} ${y - 2}h10M${x - 5} ${y + 2}h10" stroke-opacity="${o}"/>`,
};

function tileA() {
  const n = 14, size = n * CELL, rand = rng(7), field = noise(n, rand), marks = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const d = field(i, j) + (rand() - 0.5) * 0.16, x = i * CELL + CELL / 2, y = j * CELL + CELL / 2;
    if (d < 0.36) { if (rand() < 0.12) marks.push(glyph.dot(x, y, 0.55)); continue; }
    const o = r(Math.min(1, 0.45 + d * 0.6));
    if (d < 0.5) marks.push(glyph.dot(x, y, o));
    else if (d < 0.6) marks.push(glyph.dash(x, y, o));
    else if (d < 0.71) marks.push(glyph.plus(x, y, o));
    else if (d < 0.8) marks.push(glyph.slash(x, y, o));
    else marks.push(glyph.hash(x, y, o));
  }
  return svg(size, marks);
}

function tileB() {
  const n = 19, size = n * CELL, rand = rng(23), marks = [];
  for (let k = 0; k < 7; k++) {
    const x = Math.floor(rand() * n) * CELL, y = Math.floor(rand() * n) * CELL; // on cell corners, between tile A's marks
    marks.push(`<path d="M${x - 7} ${y}h14M${x} ${y - 7}v14" stroke-opacity="0.9" stroke-width="1.2"/>`);
  }
  return svg(size, marks);
}

const svg = (size, marks) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><g fill="#000" stroke="#000" stroke-width="1.1" stroke-linecap="round">${marks.join('')}</g></svg>\n`;

export const fieldTiles = () => ({ 'field-a.svg': tileA(), 'field-b.svg': tileB() });

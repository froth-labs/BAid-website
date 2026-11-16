// HTTP headers shared by the local server (server.mjs), the Cloudflare _headers file
// (written by src/build.mjs) and the Cloudflare middleware (functions/_middleware.js).
export const CSP = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";

export const BASE_HEADERS = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin' };

// Does this Accept header prefer Markdown over HTML?
export function wantsMarkdown(accept = '') {
  const q = (t) => { const m = accept.split(',').map((s) => s.trim()).find((s) => s.split(';')[0].trim() === t); if (!m) return -1; const x = m.match(/q=([\d.]+)/); return x ? parseFloat(x[1]) : 1; };
  return q('text/markdown') > 0 && q('text/markdown') >= q('text/html');
}

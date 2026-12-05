// HTTP headers shared by the local server (server.mjs), the Cloudflare _headers file
// (written by src/build.mjs) and the Cloudflare middleware (functions/_middleware.js).
import { THEME_JS, THEME_404_JS } from './inline.mjs';

// script-src has no 'unsafe-inline': the only inline scripts (src/inline.mjs) are allowed by SHA-256 hash.
// Web Crypto is in Node and in Cloudflare Workers, so server.mjs, the build and the middleware share this.
const sha256 = async (text) => 'sha256-' + btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))));
// Computed on first use, not at import: Cloudflare Workers do not allow async work at module scope.
// style-src keeps 'unsafe-inline': pages use style="--i: n" attributes for motion timing (no script risk).
let csp;
export async function getCSP() {
  if (!csp) {
    const hashes = (await Promise.all([THEME_JS, THEME_404_JS].map(sha256))).map((h) => `'${h}'`).join(' ');
    csp = `default-src 'self'; script-src 'self' ${hashes}; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; object-src 'none'`;
  }
  return csp;
}

export const BASE_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), interest-cohort=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
};
// Production only (Cloudflare serves HTTPS; the local server is plain http, where browsers ignore it anyway).
export const HSTS = 'max-age=31536000'; // no includeSubDomains: other *.frothlabs.in hosts may not have HTTPS

// Does this Accept header prefer Markdown over HTML?
export function wantsMarkdown(accept = '') {
  const q = (t) => { const m = accept.split(',').map((s) => s.trim()).find((s) => s.split(';')[0].trim() === t); if (!m) return -1; const x = m.match(/q=([\d.]+)/); return x ? parseFloat(x[1]) : 1; };
  return q('text/markdown') > 0 && q('text/markdown') >= q('text/html');
}

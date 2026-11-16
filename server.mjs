// Local server for the BAiD site. Plain files from ./public on http://localhost:8120
//   node server.mjs                 (builds first, rebuilds when content or config changes)
//   BAID_MODE=launch PORT=8121 BAID_OUT=.preview/launch node server.mjs
// Adds what a plain file server cannot: Accept: text/markdown negotiation and the waitlist endpoint.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { WAITLIST_FIELDS } from './src/waitlist-schema.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 8120;
const OUT = path.resolve(ROOT, process.env.BAID_OUT || 'public');
const DATA = path.join(ROOT, 'data', 'waitlist.jsonl');
const TYPES = { '.html': 'text/html; charset=utf-8', '.md': 'text/markdown; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.xml': 'application/xml; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.ico': 'image/x-icon' };
const CSP = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";

// Each build runs in a fresh process, so edits to content, config, templates and scripts all apply.
function rebuild(why) {
  return new Promise((done) => {
    execFile(process.execPath, [path.join(ROOT, 'src/build.mjs'), '--out', OUT], { cwd: ROOT, env: process.env }, (err, stdout, stderr) => {
      if (err) console.error('[build] failed:', (stderr || err.message).trim().split('\n').slice(0, 6).join('\n'));
      else { console.log(`[build] ${stdout.trim()}${why ? ` (${why})` : ''}`); zipped.clear(); }
      done();
    });
  });
}
const zipped = new Map();

// ---------- waitlist ----------
const hits = new Map();
const limited = (ip) => { const now = Date.now(), list = (hits.get(ip) || []).filter((t) => now - t < 600000); list.push(now); hits.set(ip, list); return list.length > 20; };
const json = (res, code, body, extra = {}) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra }); res.end(JSON.stringify(body) + '\n'); };

function waitlist(req, res) {
  if (req.method === 'GET' || req.method === 'HEAD')
    return json(res, 200, { endpoint: '/api/waitlist', method: 'POST', content_type: 'application/json', consent: "Submit only with your human's agreement, using their real email address.", fields: WAITLIST_FIELDS.map(({ name, type, required, notes }) => ({ name, type, required, notes: notes.replace(/`/g, '') })) });
  if (req.method !== 'POST') return json(res, 405, { ok: false, error: 'Use POST.' }, { Allow: 'GET, POST' });
  if (limited(req.socket.remoteAddress)) return json(res, 429, { ok: false, error: 'Too many requests. Try again in a few minutes.' });
  let raw = '', over = false;
  req.on('data', (c) => { raw += c; if (raw.length > 10000) { over = true; req.destroy(); } });
  req.on('end', () => {
    if (over) return;
    const type = req.headers['content-type'] || '', isForm = type.includes('application/x-www-form-urlencoded');
    let b;
    try { b = isForm ? Object.fromEntries(new URLSearchParams(raw)) : JSON.parse(raw || '{}'); } catch { return json(res, 400, { ok: false, error: 'Body must be JSON, for example {"email":"person@example.com"}.' }); }
    if (!b || typeof b !== 'object' || Array.isArray(b)) return json(res, 400, { ok: false, error: 'Body must be a JSON object.' });
    const entry = {};
    for (const f of WAITLIST_FIELDS) {
      const v = b[f.name] == null ? '' : String(b[f.name]).trim();
      if (!v) { if (f.required) return json(res, 400, { ok: false, error: `Missing required field: ${f.name}.` }); continue; }
      if (v.length > f.max) return json(res, 400, { ok: false, error: `Field ${f.name} is too long (max ${f.max} characters).` });
      entry[f.name] = v;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(entry.email)) return json(res, 400, { ok: false, error: 'email is not a valid address.' });
    entry.email = entry.email.toLowerCase();
    entry.submitted_by = entry.submitted_by === 'agent' ? 'agent' : 'human';
    const done = () => (isForm && (req.headers.accept || '').includes('text/html') ? (res.writeHead(303, { Location: '/?joined=1#waitlist' }), res.end()) : json(res, 200, { ok: true }));
    if (b.company_site) return done(); // honeypot: bots fill it, people never see it
    fs.mkdirSync(path.dirname(DATA), { recursive: true });
    const seen = fs.existsSync(DATA) && fs.readFileSync(DATA, 'utf8').split('\n').some((l) => { try { return JSON.parse(l).email === entry.email; } catch { return false; } });
    if (!seen) fs.appendFileSync(DATA, JSON.stringify({ ...entry, at: new Date().toISOString() }) + '\n');
    done();
  });
}

// ---------- static files ----------
function wantsMarkdown(accept = '') {
  const q = (t) => { const m = accept.split(',').map((s) => s.trim()).find((s) => s.split(';')[0].trim() === t); if (!m) return -1; const x = m.match(/q=([\d.]+)/); return x ? parseFloat(x[1]) : 1; };
  return q('text/markdown') > 0 && q('text/markdown') >= q('text/html');
}

function resolve(urlPath, accept) {
  const clean = path.posix.normalize(decodeURIComponent(urlPath)).replace(/\/+$/, '') || '/';
  if (clean.includes('\0') || clean.split('/').includes('..')) return null;
  const isPage = !path.extname(clean);
  const tries = [];
  if (isPage && wantsMarkdown(accept)) tries.push(clean === '/' ? '/index.md' : `${clean}.md`);
  if (isPage) tries.push(clean === '/' ? '/index.html' : `${clean}/index.html`, `${clean}.html`); else tries.push(clean);
  for (const t of tries) { const f = path.join(OUT, t); if (f.startsWith(OUT) && fs.existsSync(f) && fs.statSync(f).isFile()) return { file: f, isPage, route: clean }; }
  return null;
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/api/waitlist') return waitlist(req, res);
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, { Allow: 'GET, HEAD' }); return res.end(); }
  let hit; try { hit = resolve(url.pathname, req.headers.accept); } catch { hit = null; }
  if (!hit) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Not found. Start at / or /llms.txt\n'); }
  const ext = path.extname(hit.file), stat = fs.statSync(hit.file), etag = `"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`;
  const headers = {
    'Content-Type': TYPES[ext] || 'application/octet-stream', ETag: etag, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Cache-Control': url.searchParams.has('v') || ext === '.woff2' ? 'public, max-age=31536000, immutable' : 'no-cache',
  };
  if (hit.isPage) { headers.Vary = 'Accept'; headers.Link = `<${hit.route === '/' ? '/index' : hit.route}.md>; rel="alternate"; type="text/markdown"`; }
  if (ext === '.html') headers['Content-Security-Policy'] = CSP;
  if (ext === '.md' || ext === '.txt' || hit.file.endsWith('agent.json')) headers['Access-Control-Allow-Origin'] = '*';
  if (req.headers['if-none-match'] === etag) { res.writeHead(304, headers); return res.end(); }
  let body = fs.readFileSync(hit.file);
  const enc = req.headers['accept-encoding'] || '';
  if (/^(text|application\/(json|xml)|image\/svg)/.test(headers['Content-Type']) && body.length > 1024 && /\b(br|gzip)\b/.test(enc)) {
    const kind = /\bbr\b/.test(enc) ? 'br' : 'gzip', key = `${hit.file}:${etag}:${kind}`;
    if (!zipped.has(key)) zipped.set(key, kind === 'br' ? zlib.brotliCompressSync(body, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 } }) : zlib.gzipSync(body));
    body = zipped.get(key); headers['Content-Encoding'] = kind; headers.Vary = headers.Vary ? headers.Vary + ', Accept-Encoding' : 'Accept-Encoding';
  }
  headers['Content-Length'] = body.length;
  res.writeHead(200, headers); res.end(req.method === 'HEAD' ? undefined : body);
});

await rebuild();
let timer;
for (const p of ['content', 'src', 'site.config.json']) {
  fs.watch(path.join(ROOT, p), { recursive: true }, (ev, f) => { clearTimeout(timer); timer = setTimeout(() => rebuild(`${p}${f ? '/' + f : ''} changed`), 200); });
}
server.listen(PORT, () => console.log(`BAiD site: http://localhost:${PORT}  (serving ${path.relative(ROOT, OUT)}/)`));

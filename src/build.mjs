// BAiD site build. One content source (content/*.md) -> two renderings:
// the designed HTML page and clean Markdown at the same path + .md.
// Usage: node src/build.mjs [--mode teaser|launch] [--out public]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { marked } from 'marked';
import { LOGO, strokeVertices, centreline, svgPath, outlinePath } from './logo-geometry.mjs';
import { ECHO_STEP } from './assets/js/schedule.js';
import { fieldTiles } from './field.mjs';
import { getCSP, BASE_HEADERS, HSTS } from './headers.mjs';
import { THEME_404_JS } from './inline.mjs';
import { WAITLIST_FIELDS, WAITLIST_PATH } from './waitlist-schema.mjs';
import * as T from './templates.mjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const PAGES = ['index', 'agents', 'docs', 'pricing', 'company', 'login'];
const CSS = ['site.css', 'fx.css', 'shell.css', 'calm.css', 'texture.css', 'signal.css', 'award.css']; // concatenated into one stylesheet

// ---------- content pipeline ----------
const applyMode = (text, mode) =>
  text.replace(/^[ \t]*<!--\s*(teaser|launch)\s*-->[ \t]*\r?\n([\s\S]*?)^[ \t]*<!--\s*\/\1\s*-->[ \t]*\r?\n?/gm, (m, tag, body) => (tag === mode ? body : ''));

function frontmatter(text, mode) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  const raw = {};
  if (m) for (const line of m[1].split(/\r?\n/)) { const i = line.indexOf(':'); if (i > 0) raw[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^"(.*)"$/, '$1'); }
  const meta = {};
  for (const [k, v] of Object.entries(raw)) { const [base, md] = k.split('.'); if (!md) meta[base] ??= v; else if (md === mode) meta[base] = v; }
  return { meta, body: m ? text.slice(m[0].length) : text };
}

const interpolate = (text, vars, where) =>
  text.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (m, k) => { if (!(k in vars)) throw new Error(`Unknown variable {{${k}}} in ${where}`); return vars[k]; });

// Clean Markdown: drop the layout directives and anchor hints, keep every word.
const toMarkdown = (src) =>
  src.replace(/^:::.*$/gm, '').replace(/[ \t]*\{#[\w-]+\}/g, '').replace(/<!--\/?log-->\n?/g, '').replace(/\n{3,}/g, '\n\n').trim() + '\n';

function toBlocks(src) {
  const blocks = []; let cur = null, loose = [];
  const flush = () => { if (loose.join('').trim()) blocks.push({ type: 'prose', attrs: {}, body: loose.join('\n') }); loose = []; };
  for (const line of src.split('\n')) {
    const open = line.match(/^:::\s*(\w+)(.*)$/);
    if (!cur && open) { flush(); const attrs = {}; for (const a of open[2].matchAll(/(\w+)=(?:"([^"]*)"|(\S+))/g)) attrs[a[1]] = a[2] ?? a[3]; cur = { type: open[1], attrs, lines: [] }; }
    else if (cur && /^:::\s*$/.test(line)) { blocks.push({ type: cur.type, attrs: cur.attrs, body: cur.lines.join('\n') }); cur = null; }
    else (cur ? cur.lines : loose).push(line);
  }
  if (cur) throw new Error(`Unclosed ::: ${cur.type} block`);
  flush();
  return blocks;
}

// ---------- 404 ----------
// Cloudflare Pages serves 404.html for unknown paths. Without it, Pages would answer every
// unknown path with the home page, which confuses people, crawlers and agents alike.
function notFound(ctx) {
  return `<!doctype html><html lang="en" data-theme="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>Not found · ${ctx.config.name}</title><link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="stylesheet" href="${ctx.assets.css}">
<script>${THEME_404_JS}</script></head>
<body><main class="wrap" style="min-height:100vh;min-height:100svh;display:grid;align-content:center;gap:20px;max-width:640px">
<p class="label mono">404</p><h1>Nothing at this address.</h1>
<p style="color:var(--muted)">Start at <a href="/">the home page</a>. If you are an AI agent, start at <a href="/llms.txt">/llms.txt</a>.</p>
</main></body></html>
`;
}

// ---------- logo ----------
function logoData() {
  const prims = strokeVertices().map((V) => centreline(V, LOGO.r));
  return { paths: prims.map(svgPath), outlines: prims.map((p) => outlinePath(p, LOGO.r - 2.5)), w: +(LOGO.r * 2).toFixed(1) };
}
function standaloneSvg(lg, { top, e1, e2, bg }) {
  const g = (dy, c) => `<g transform="translate(0 ${dy})" stroke="${c}">${lg.paths.map((d) => `<path d="${d}"/>`).join('')}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" role="img" aria-label="BAiD">${bg ? `<rect width="1024" height="1024" fill="${bg}"/>` : ''}<g fill="none" stroke-width="${lg.w}" stroke-linecap="round" stroke-linejoin="round">${g(ECHO_STEP * 2, e2)}${g(ECHO_STEP, e1)}${g(0, top)}</g></svg>\n`;
}

// ---------- background art ----------
// For each slot, src/assets/media/<id>.avif and .webp (made by tools/media.mjs from media-raw/) turn on a decorative
// layer behind that section. Without the files nothing renders. <id>-2800.* are the wide variants for srcset.
export const ART_IDS = ['problem', 'guard', 'bg-next', 'bg-waitlist'];
async function artSlots(out) {
  const dir = path.join(ROOT, 'src/assets/media'), art = {};
  if (!fs.existsSync(dir)) return art; // no art yet: the site is complete without it, and sharp is not needed
  const { default: sharp } = await import('sharp');
  for (const id of ART_IDS) {
    const files = [];
    for (const ext of ['avif', 'webp']) for (const suffix of ['', '-2800']) {
      const f = path.join(dir, `${id}${suffix}.${ext}`);
      if (fs.existsSync(f)) files.push({ name: `${id}${suffix}.${ext}`, ext, w: (await sharp(f).metadata()).width });
    }
    if (!files.some((f) => f.ext === 'avif' && f.name === `${id}.avif`) || !files.some((f) => f.name === `${id}.webp`)) {
      if (files.length) console.warn(`[build] art for ${id} is incomplete (needs ${id}.avif and ${id}.webp); skipped. Rerun node tools/media.mjs ${id}.`);
      continue;
    }
    const m = await sharp(path.join(dir, `${id}.webp`)).metadata();
    fs.mkdirSync(path.join(out, 'assets/media'), { recursive: true });
    for (const f of files) fs.copyFileSync(path.join(dir, f.name), path.join(out, 'assets/media', f.name));
    art[id] = { files, w: m.width, h: m.height };
  }
  return art;
}

// Optional hero video (tools/media.mjs makes it from media-raw/hero-video.mp4): renders only when all three files exist.
const VIDEO = ['hero-video.webm', 'hero-video.mp4', 'hero-video-poster.avif'];
async function heroVideo(out) {
  const dir = path.join(ROOT, 'src/assets/media');
  if (!VIDEO.every((f) => fs.existsSync(path.join(dir, f)))) return null;
  const { default: sharp } = await import('sharp');
  const { width: w, height: h } = await sharp(path.join(dir, VIDEO[2])).metadata();
  fs.mkdirSync(path.join(out, 'assets/media'), { recursive: true });
  for (const f of VIDEO) fs.copyFileSync(path.join(dir, f), path.join(out, 'assets/media', f));
  return { w, h, poster: '/assets/media/' + VIDEO[2], sources: [{ src: '/assets/media/' + VIDEO[0], type: 'video/webm' }, { src: '/assets/media/' + VIDEO[1], type: 'video/mp4' }] };
}

// ---------- build ----------
export async function build(opts = {}) {
  const config = JSON.parse(read('site.config.json'));
  const mode = opts.mode || process.env.BAID_MODE || config.mode;
  if (!['teaser', 'launch'].includes(mode)) throw new Error(`mode must be "teaser" or "launch", got "${mode}"`);
  const out = path.resolve(ROOT, opts.out || 'public');
  const site = config.siteUrl.replace(/\/$/, '');
  const demo = JSON.parse(read('content/data/demo.json'));
  const lg = logoData();

  // build log entries
  const logDir = path.join(ROOT, 'content/log');
  const log = fs.readdirSync(logDir).filter((f) => f.endsWith('.md')).sort().reverse().map((f) => {
    const { meta, body } = frontmatter(fs.readFileSync(path.join(logDir, f), 'utf8'), mode);
    return { ...meta, body: body.trim().replace(/\s*\n\s*/g, ' ') };
  }).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

  const vars = {
    'check.record': demo.check.record, 'check.latest': String(demo.check.latest), 'check.okSaw': String(demo.check.rows.find((r) => r.verdict === 'passes').saw), 'check.staleSaw': String(demo.check.rows.find((r) => r.verdict === 'flagged').saw),
    ...Object.fromEntries(['agents', 'perAgent', 'tasks', 'total', 'lost', 'flagged', 'missed', 'protectLost', 'gaveUp', 'retries', 'scope'].map((k) => ['numbers.' + k, String(demo.numbers[k])])),
    name: config.name, siteUrl: site, mode, status: config.status[mode],
    'x.url': config.contact.x, 'x.handle': config.contact.xHandle,
    'waitlist.url': new URL(WAITLIST_PATH, site + '/').href,
    'waitlist.fieldsTable': ['| Field | Type | Required | Notes |', '| --- | --- | --- | --- |', ...WAITLIST_FIELDS.map((f) => `| \`${f.name}\` | ${f.type} | ${f.required ? 'yes' : 'no'} | ${f.notes} |`)].join('\n'),
    'launch.repo': config.launch.repo, 'launch.docs': config.launch.docs, 'launch.install': config.launch.install,
    'guard.label': demo.guard.label, // Figure 1 (two agents, one record)
    log: '<!--log-->\n' + log.map((e) => `- **${e.date}. ${e.title}.** ${e.body} [On X](${e.link})`).join('\n') + '\n<!--/log-->',
  };

  // pages: source -> markdown + blocks
  const pages = PAGES.map((name) => {
    const { meta, body } = frontmatter(applyMode(read(`content/${name}.md`), mode), mode);
    const src = interpolate(body, vars, `content/${name}.md`);
    const slug = meta.slug || name, route = slug === 'index' ? '/' : `/${slug}`;
    // The Markdown file opens with the same facts the HTML page carries in its <head>.
    const head = ['---', `title: ${JSON.stringify(meta.title)}`, `description: ${JSON.stringify(meta.description)}`, `url: ${site}${route}`, `product: ${config.name}`, `status: ${JSON.stringify(config.status[mode])}`, `site_mode: ${mode}`, '---', '', ''].join('\n');
    const footer = `\n---\n\nThis is the Markdown version of ${site}${route}. Site index for agents: ${site}/llms.txt\n`;
    const mdBody = toMarkdown(src);
    return { name, slug, route, mdRoute: `/${slug}.md`, meta, mdBody, md: head + mdBody + footer, blocks: toBlocks(src) };
  });

  // assets (the output folder is wiped first, so it must be a dedicated folder inside the project)
  const rel = path.relative(ROOT, out);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel) || !/^(public|\.preview[\\/][\w-]+)$/.test(rel)) throw new Error(`Refusing to build into "${out}". Use ./public or ./.preview/<name>.`);
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(path.join(out, 'assets'), { recursive: true });
  // Content-hashed file names (Pages ignores ?v= for caching): the CSS is minified and named by its hash,
  // the scripts are bundled and split by esbuild, which names every file and chunk by hash and rewrites the imports.
  const esbuild = await import('esbuild');
  const hash = (text) => crypto.createHash('sha1').update(text).digest('hex').slice(0, 8);
  const css = (await esbuild.transform(CSS.map((f) => read(`src/assets/css/${f}`)).join('\n'), { loader: 'css', minify: true })).code;
  fs.mkdirSync(path.join(out, 'assets/css'), { recursive: true });
  const cssName = `/assets/css/site.${hash(css)}.css`;
  fs.writeFileSync(path.join(out, cssName), css);
  // three.js is bundled locally with the 3D mark (no CDN); demo.js loads it lazily.
  const js = await esbuild.build({
    entryPoints: { app: path.join(ROOT, 'src/assets/js/app.js'), mark3d: path.join(ROOT, 'src/mark3d.js'), docs: path.join(ROOT, 'src/assets/js/docs.js') },
    bundle: true, splitting: true, minify: true, format: 'esm', target: 'es2020', outdir: path.join(out, 'assets/js'),
    entryNames: '[name]-[hash]', chunkNames: '[name]-[hash]', publicPath: '/assets/js', metafile: true, legalComments: 'none', logLevel: 'warning',
  });
  const entry = (name) => '/' + path.relative(out, path.resolve(Object.keys(js.metafile.outputs).find((o) => js.metafile.outputs[o].entryPoint && path.basename(o).startsWith(name + '-')))).split(path.sep).join('/');
  const assets = { css: cssName, app: entry('app'), mark: entry('mark3d'), docs: entry('docs') };
  fs.copyFileSync(path.join(ROOT, 'node_modules/three/LICENSE'), path.join(out, 'assets/js/three.LICENSE.txt'));
  fs.mkdirSync(path.join(out, 'assets/img'), { recursive: true });
  for (const [name, body] of Object.entries(fieldTiles())) fs.writeFileSync(path.join(out, 'assets/img', name), body); // background field, see src/field.mjs
  fs.mkdirSync(path.join(out, 'assets/fonts'), { recursive: true });
  for (const [from, to] of [['geist-sans/Geist-Variable.woff2', 'Geist-Variable.woff2'], ['geist-mono/GeistMono-Variable.woff2', 'GeistMono-Variable.woff2']])
    fs.copyFileSync(path.join(ROOT, 'node_modules/geist/dist/fonts', from), path.join(out, 'assets/fonts', to));
  fs.copyFileSync(path.join(ROOT, 'node_modules/geist/LICENSE.txt'), path.join(out, 'assets/fonts/LICENSE.txt'));
  // Clash Display (Fontshare, ITF Free Font License: self-hosting on our own site is allowed; the file must not be
  // modified, subset or converted, and must not be put anywhere public for others to download, e.g. a public repo).
  for (const f of ['ClashDisplay-Variable.woff2', 'ClashDisplay-LICENSE.txt']) fs.copyFileSync(path.join(ROOT, 'src/assets/fonts', f), path.join(out, 'assets/fonts', f));

  // brand SVGs (traced from brand/*.png), also saved next to the PNG sources
  const svgs = {
    'baid-mark-on-ink.svg': standaloneSvg(lg, { top: '#F1E3CC', e1: '#66625A', e2: '#3A3934' }),
    'baid-mark-on-cream.svg': standaloneSvg(lg, { top: '#0B0C0E', e1: '#9F978A', e2: '#C6BBA8' }),
    'baid-icon-ink.svg': standaloneSvg(lg, { top: '#F1E3CC', e1: '#66625A', e2: '#3A3934', bg: '#0B0C0E' }),
    'baid-icon-cream.svg': standaloneSvg(lg, { top: '#0B0C0E', e1: '#9F978A', e2: '#C6BBA8', bg: '#F1E3CC' }),
  };
  fs.mkdirSync(path.join(out, 'assets/brand'), { recursive: true });
  for (const [f, s] of Object.entries(svgs)) { fs.writeFileSync(path.join(out, 'assets/brand', f), s); fs.writeFileSync(path.join(ROOT, 'brand', f), s); }
  fs.writeFileSync(path.join(out, 'favicon.svg'), svgs['baid-icon-ink.svg']);

  // OG images are rendered by `npm run og` (canvas render of the 3D mark) and copied here
  fs.mkdirSync(path.join(out, 'og'), { recursive: true });
  for (const p of pages) { const f = path.join(ROOT, `src/assets/og/${mode}-${p.slug}.png`); if (fs.existsSync(f)) fs.copyFileSync(f, path.join(out, 'og', `${p.slug}.png`)); else { console.warn(`[build] missing ${path.relative(ROOT, f)}: og:image for ${p.route} will 404. Run npm run og.`); if (mode === 'launch') process.exitCode = 1; } }
  const art = await artSlots(out);
  const ctx = { config, mode, site, demo, lg, log, pages, vars, assets, art, heroVideo: await heroVideo(out), fields: WAITLIST_FIELDS, today: new Date().toISOString().slice(0, 10) };

  // <slug>.html, not <slug>/index.html: Cloudflare Pages serves it at /<slug> with no trailing-slash redirect
  for (const p of pages) {
    fs.writeFileSync(path.join(out, `${p.slug}.html`), T.page(p, ctx));
    fs.writeFileSync(path.join(out, `${p.slug}.md`), p.md);
  }
  fs.writeFileSync(path.join(out, '404.html'), notFound(ctx));
  fs.mkdirSync(path.join(out, '_og'), { recursive: true });
  fs.writeFileSync(path.join(out, '_og/index.html'), T.ogPage(ctx));
  fs.writeFileSync(path.join(out, '_og/og.js'), T.ogScript(ctx));

  // ---------- files for agents ----------
  const status = config.status[mode], summary = config.summary[mode];
  const llms = [
    `# ${config.name}`, '', `> ${summary}`, '',
    `Status: ${status}`, mode === 'teaser' ? 'Site mode: teaser. This is the pre-launch site for BAiD Guard. How it works inside and the install steps will be published at launch; the source code is public.' : 'Site mode: launch. The product is released; install steps, source code and docs are linked below.', `For: ${config.audience}`, '',
    'Facts to keep straight: BAiD has no customers, testimonials or star counts. The only measured numbers are from our own synthetic demo on a laptop (50 agents, 10 updates each, 5 tasks): report mode flagged all 482 lost updates; protect mode left 23 lost and 57 gave up after 10 retries. Report and protect modes are merged; there is no published package yet.', '',
    '## Pages', '', ...pages.map((p) => `- [${p.meta.nav}](${site}${p.mdRoute}): ${p.meta.description}`), '',
    '## Machine-readable', '',
    `- [agent.json](${site}/.well-known/agent.json): name, description, status, mode, links and contact as JSON.`,
    `- [Sitemap](${site}/sitemap.xml): every HTML and Markdown route.`, '',
    '## Optional', '',
    `- [Full text](${site}/llms-full.txt): every page above in one file.`,
    `- [${config.contact.xHandle} on X](${config.contact.x}): build log and contact.`,
    `- [Source code](${config.launch.repo})`, ...(mode === 'launch' ? [`- [Docs](${config.launch.docs})`] : []), '',
  ].join('\n');
  fs.writeFileSync(path.join(out, 'llms.txt'), llms);
  fs.writeFileSync(path.join(out, 'llms-full.txt'),
    [`# ${config.name}: full text`, '', `> ${summary}`, '', `Status: ${status} Site mode: ${mode}. This file contains every page of ${site} as Markdown, one after another.`, '',
      ...pages.flatMap((p) => ['---', '', `Source: ${site}${p.mdRoute}`, '', p.mdBody.trim(), '']), ''].join('\n'));

  const agent = {
    name: config.name, description: summary,
    status: mode === 'launch' ? 'released' : 'in_development', status_note: status, mode,
    audience: config.audience, url: site + '/',
    links: {
      ...Object.fromEntries(pages.flatMap((p) => { const k = p.slug === 'index' ? 'home' : p.slug; return [[k, site + p.route], [`${k}_markdown`, site + p.mdRoute]]; })),
      llms_txt: site + '/llms.txt', llms_full_txt: site + '/llms-full.txt', sitemap: site + '/sitemap.xml',
      repository: config.launch.repo, ...(mode === 'launch' ? { docs: config.launch.docs } : { waitlist: site + '/#waitlist' }),
    },
    ...(mode === 'teaser' ? { waitlist: { endpoint: vars['waitlist.url'], method: 'POST', content_type: 'application/json', consent: "Submit only with your human's agreement, using their real email address.", fields: WAITLIST_FIELDS.map(({ name, type, required, notes }) => ({ name, type, required, notes: notes.replace(/`/g, '') })) } } : {}),
    interfaces: { mcp: { status: 'coming_soon', note: 'Preview. Not available yet and may change.', tools: [
      { name: 'recall', arguments: { query: 'string', token_budget: 'integer' }, returns: 'Context relevant to the query, sized to fit the token budget.' },
      { name: 'remember', arguments: { fact: 'string' }, returns: 'Confirmation that the fact was stored, plus stale_writes: a list of writes made from an outdated view, each with entity, seen, latest and by. In protect mode a stale write is refused with 409 stale_write.' }] } },
    facts: { customers: 'none yet', testimonials: 'none', demo: 'The only measured numbers are from our own synthetic demo on a laptop: 50 agents x 10 updates on 5 tasks. Report mode: 482 of 500 updates lost, all 482 flagged, 0 missed. Protect mode: 23 lost, 57 updates gave up after 10 retries. Not a benchmark of your workload.', report_mode: 'merged', install: 'nothing to install yet' },
    contact: { x: config.contact.x, x_handle: config.contact.xHandle, ...(config.contact.email ? { email: config.contact.email } : {}) },
    updated: ctx.today,
  };
  fs.mkdirSync(path.join(out, '.well-known'), { recursive: true });
  fs.writeFileSync(path.join(out, '.well-known/agent.json'), JSON.stringify(agent, null, 2) + '\n');

  const urls = [...pages.map((p) => p.route), ...pages.map((p) => p.mdRoute), '/llms.txt', '/llms-full.txt'];
  fs.writeFileSync(path.join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((r) => `  <url><loc>${site}${r}</loc><lastmod>${ctx.today}</lastmod></url>`).join('\n')}\n</urlset>\n`);

  const bots = ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-User', 'Claude-SearchBot', 'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot-Extended', 'Amazonbot', 'DuckAssistBot', 'MistralAI-User', 'Meta-ExternalAgent', 'CCBot'];
  fs.writeFileSync(path.join(out, 'robots.txt'), [
    '# Humans, crawlers and AI agents are all welcome here.', '# Agents: start at /llms.txt. Every page is also Markdown at its address plus .md', '',
    'User-agent: *', 'Allow: /', 'Disallow: /_og/', '',
    ...bots.map((b) => `User-agent: ${b}`), 'Allow: /', 'Disallow: /_og/', '',
    `Sitemap: ${site}/sitemap.xml`, ''].join('\n'));

  // ---------- Cloudflare Pages ----------
  // _headers: the same headers server.mjs sends. _routes.json: only pages and /api/* run a function
  // (functions/_middleware.js, functions/api/subscribe.js); every other file is served directly.
  const CSP = await getCSP();
  fs.writeFileSync(path.join(out, '_headers'), [
    '/*', ...Object.entries({ ...BASE_HEADERS, 'Strict-Transport-Security': HSTS }).map(([k, val]) => `  ${k}: ${val}`), `  Content-Security-Policy: ${CSP}`, '',
    ...pages.flatMap((p) => [p.mdRoute, '  Content-Type: text/markdown; charset=utf-8', '  Access-Control-Allow-Origin: *', '']),
    ...['/llms.txt', '/llms-full.txt', '/.well-known/agent.json'].flatMap((r) => [r, '  Access-Control-Allow-Origin: *', '']),
    // CSS and JS are named by content hash, so they never change under the same URL. HTML and .md stay revalidated.
    '/assets/css/*', '  Cache-Control: public, max-age=31536000, immutable', '',
    '/assets/js/*', '  Cache-Control: public, max-age=31536000, immutable', '',
    '/assets/fonts/*', '  Cache-Control: public, max-age=31536000, immutable', '',
    '/assets/img/*', '  Cache-Control: public, max-age=86400', '',
    '/assets/media/*', '  Cache-Control: public, max-age=86400', '',
    '/assets/brand/*', '  Cache-Control: public, max-age=86400', '',
    '/og/*', '  Cache-Control: public, max-age=86400', '',
    '/_og/*', '  X-Robots-Tag: noindex', '',
  ].join('\n'));
  fs.writeFileSync(path.join(out, '_routes.json'), JSON.stringify({ version: 1, include: [...pages.map((p) => p.route), '/api/*'], exclude: [] }, null, 2) + '\n');

  return { mode, out, pages: pages.map((p) => p.route) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const arg = (k) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : undefined; };
  build({ mode: arg('mode'), out: arg('out') }).then((r) => console.log(`built ${r.pages.join(', ')} in ${r.mode} mode -> ${path.relative(ROOT, r.out) || '.'}`)).catch((e) => { console.error(e); process.exit(1); });
}

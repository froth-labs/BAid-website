// HTML renderings of the content blocks. The Markdown rendering lives in build.mjs (toMarkdown).
import { Marked } from 'marked';
import { ECHO_STEP } from './assets/js/schedule.js';
import { WAITLIST_PATH } from './waitlist-schema.mjs';
import { THEME_JS } from './inline.mjs';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slugify = (s) => s.toLowerCase().replace(/<[^>]+>/g, '').replace(/&[^;]+;/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function makeMarked(site) {
  const m = new Marked({ gfm: true });
  m.use({
    walkTokens(t) { // typographic quotes in prose only (never in code)
      if (t.type === 'text' && !t.tokens) t.text = t.text.replace(/(\w)'(\w)/g, '$1’$2').replace(/"([^"]+)"/g, '“$1”');
    },
    renderer: {
      heading({ tokens, depth }) {
        let html = this.parser.parseInline(tokens), id;
        const x = html.match(/\s*\{#([\w-]+)\}\s*$/);
        if (x) { id = x[1]; html = html.slice(0, x.index); } else id = slugify(html);
        return `<h${depth} id="${id}">${html}</h${depth}>\n`;
      },
      code({ text, lang }) {
        return `<div class="code"><div class="code-bar"><span class="mono">${esc(lang || 'text')}</span><button type="button" class="copy" data-copy>Copy</button></div><pre tabindex="0"><code>${esc(text)}</code></pre></div>\n`;
      },
      link({ href, tokens }) {
        const ext = /^https?:/.test(href) && !href.startsWith(site);
        return `<a href="${esc(href)}"${ext ? ' rel="noopener"' : ''}>${this.parser.parseInline(tokens)}</a>`;
      },
    },
  });
  return m;
}

// ---------- the mark ----------
export function markSvg(lg, { cls = '', interactive = false, follow = false, viewBox = '258 176 508 672', label = '' } = {}) {
  const strokes = lg.paths.map((d) => `<path d="${d}"/>`).join('');
  const echo = (k) => `<g class="mark-e${k}" data-echo="${k}"${follow ? '' : ` style="transform:translateY(${k * ECHO_STEP}px)"`}>${strokes}</g>`;
  const extra = !interactive ? '' :
    [1, 2].map((k) => `<g class="mark-ring" data-ring="${k}" style="opacity:0">${lg.outlines.map((d) => `<path d="${d}"/>`).join('')}</g>`).join('') +
    lg.paths.map((d, i) => `<path class="mark-comet" data-comet="${i}" pathLength="1" d="${d}" style="opacity:0"/>`).join('');
  return `<svg class="mark ${cls}" viewBox="${viewBox}" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'} fill="none" stroke-width="${lg.w}" stroke-linecap="round" stroke-linejoin="round">${echo(2)}${echo(1)}<g class="mark-top">${strokes}</g>${extra}</svg>`;
}

// ---------- intro ----------
// The opening curtain: the two strokes of the mark, each with its own half of the screen.
// They are pulled apart and the page opens between them (src/assets/js/intro.js).
// Shown only when the <head> script adds html.intro, so with JavaScript off it never appears.
function introCurtain(lg) {
  const one = (i) => `<svg class="intro-mark intro-mark--${'ab'[i]}" viewBox="258 176 508 672" fill="none" stroke-width="${lg.w}" stroke-linecap="round" stroke-linejoin="round">${[2, 1].map((k) => `<g class="mark-e${k} intro-e${k}"><path d="${lg.paths[i]}"/></g>`).join('')}<g class="mark-top"><path d="${lg.paths[i]}"/></g></svg>`;
  return `<div class="intro-curtain" aria-hidden="true" data-intro><i class="intro-half intro-half--a"></i><i class="intro-half intro-half--b"></i><i class="intro-seam"></i>${one(0)}${one(1)}</div>`;
}

// ---------- blocks ----------
function splitBy(tokens, depth) { // -> [{head, body:[]}] split on headings of a given depth
  const out = []; let cur = { head: null, body: [] };
  for (const t of tokens) { if (t.type === 'heading' && t.depth === depth) { out.push(cur); cur = { head: t, body: [] }; } else cur.body.push(t); }
  out.push(cur); return out;
}
const isActions = (t) => t.type === 'paragraph' && t.tokens.length && t.tokens.every((x) => x.type === 'link' || (x.type === 'text' && !x.text.trim()));

// fig. 3: a team of agents reading through one working set (in design). Markup only; the loop is CSS (signal.css).
function nextFigure() {
  const ys = [50, 100, 150, 200, 250], names = 'ABCDE';
  const agents = ys.map((y, i) => '<g class="nx-agent"><circle cx="40" cy="' + y + '" r="16"/><text x="40" y="' + (y + 5.5) + '" text-anchor="middle">' + names[i] + '</text></g>').join('');
  const wires = ys.map((y) => '<line class="nx-wire" x1="58" y1="' + y + '" x2="185" y2="' + y + '"/>').join('');
  const cards = [62, 98].map((y) => '<g class="nx-card"><rect x="200" y="' + y + '" width="130" height="30" rx="3"/><rect class="nx-bar" x="210" y="' + (y + 12) + '" width="64" height="6" rx="1"/></g>').join('');
  return '<svg class="nx-svg" viewBox="0 0 520 300" preserveAspectRatio="xMidYMid meet" aria-hidden="true">'
    + wires + '<line class="nx-wire" x1="345" y1="150" x2="430" y2="150"/>' + agents
    + '<rect class="nx-set" x="185" y="16" width="160" height="268" rx="4"/><text class="nx-lab" x="265" y="42" text-anchor="middle">team working set</text>' + cards
    + '<g class="nx-card nx-card--new"><rect class="nx-slot" x="200" y="190" width="130" height="30" rx="3"/><rect class="nx-fill" x="200" y="190" width="130" height="30" rx="3"/><rect class="nx-bar nx-fillbar" x="210" y="202" width="64" height="6" rx="1"/></g>'
    + '<text class="nx-lab nx-merge" x="265" y="258" text-anchor="middle">2 reads → 1 fetch</text>'
    + '<rect class="nx-mem" x="430" y="110" width="70" height="80" rx="4"/><text class="nx-lab" x="465" y="214" text-anchor="middle">memory</text>'
    + '<g class="nx-chip nx-chip--1"><rect x="62" y="40" width="58" height="20" rx="3"/><text x="91" y="54.5" text-anchor="middle">search</text></g>'
    + '<g class="nx-chip nx-chip--2"><rect x="62" y="140" width="58" height="20" rx="3"/><text x="91" y="154.5" text-anchor="middle">search</text></g>'
    + '<circle class="nx-ans nx-ans--1" cx="185" cy="50" r="5"/><circle class="nx-ans nx-ans--2" cx="185" cy="150" r="5"/></svg>';
}

// fig. 5: one write, twice. Agent A, agent B, the record; A's late write is orange. ev positions are percent of the width.
function storyTimeline(st, on) {
  const e = st.ev, at = (v) => 'left:' + v + '%';
  const dly = (ms) => '--t:' + (ms + (on ? 1700 : 0)) + 'ms';
  const seg = (l, r, cls, text, ms) => '<i class="sm-seg ' + cls + '" style="left:' + l + '%;width:' + (r - l) + '%;' + dly(ms) + '"><b>' + esc(text) + '</b></i>';
  const lastB = on ? 100 : e.aWrite;
  return '<div class="sm sm--' + (on ? 'on' : 'off') + '" aria-hidden="true"><p class="sm-h mono">' + (on ? 'with Guard' : 'without Guard') + '</p><div class="sm-grid">'
    + '<div class="sm-names mono"><span>A</span><span>B</span><span>record</span></div><div class="sm-plot">'
    + '<i class="sm-i sm-span sm-span--a' + (on ? '' : ' is-stale') + '" style="left:' + e.aRead + '%;width:' + (e.aWrite - e.aRead) + '%;' + dly(150) + '"></i>'
    + '<i class="sm-i sm-span sm-span--b" style="left:' + e.bRead + '%;width:' + (e.bWrite - e.bRead) + '%;' + dly(400) + '"></i>'
    + '<i class="sm-i sm-dot sm-a" style="' + at(e.aRead) + ';' + dly(0) + '"></i><i class="sm-i sm-dot sm-b" style="' + at(e.bRead) + ';' + dly(250) + '"></i>'
    + '<i class="sm-i sm-w sm-b" style="' + at(e.bWrite) + ';' + dly(700) + '"></i>'
    + '<i class="sm-i sm-w sm-a ' + (on ? 'is-refused' : 'is-stale') + '" style="' + at(e.aWrite) + ';' + dly(1200) + '"></i>'
    + (on ? '<span class="sm-flag mono" style="right:' + (100 - e.aWrite) + '%;' + dly(1500) + '">flagged, refused</span>' : '')
    + seg(0, e.bWrite, 'is-start', st.seg.start, 0) + seg(e.bWrite, lastB, 'is-b', st.seg.b, 800) + (on ? '' : seg(e.aWrite, 100, 'is-stale', st.seg.aStale, 1300))
    + '</div></div></div>';
}

function renderBlocks(page, ctx) {
  const m = makeMarked(ctx.site);
  const inline = (tokens) => m.Parser.parseInline(tokens, m.defaults);
  const html = (tokens) => { const list = Object.assign([...tokens], { links: {} }); return m.parser(list).replace(/<table>/g, '<div class="table-wrap"><table>').replace(/<\/table>/g, '</table></div>'); };
  const lex = (body) => { const t = m.lexer(body); m.walkTokens(t, m.defaults.walkTokens); return t.filter((x) => x.type !== 'space'); };
  let n = 0; let formId = 0;
  const label = (b) => (b.attrs.label ? `<p class="label mono"><span>${String(++n).padStart(2, '0')}</span><span class="sr">${esc(b.attrs.label)}</span><span aria-hidden="true" data-scramble>${esc(b.attrs.label)}</span></p>` : '');
  const buttons = (t) => `<p class="actions">${t.tokens.filter((x) => x.type === 'link').map((l, i) => `<a class="btn${i ? ' btn--quiet' : ''}" href="${esc(l.href)}"${/^https?:/.test(l.href) ? ' rel="noopener"' : ''}>${inline(l.tokens)}</a>`).join('')}</p>`;
  const form = (big) => { const id = `wl-email-${++formId}`; return `<form class="wl${big ? ' wl--big' : ''}" data-waitlist action="${WAITLIST_PATH}" method="post">
      <label class="sr" for="${id}">Email address</label>
      <input id="${id}" name="email" type="email" autocomplete="email" inputmode="email" placeholder="you@company.com" required>
      <input class="hp" type="text" name="company_site" tabindex="-1" autocomplete="off" aria-hidden="true">
      <button class="btn" type="submit">Join the waitlist</button>
      <p class="wl-msg mono" role="status" aria-live="polite"></p>
    </form>`; };
  const list = (t) => {
    if (t.ordered) return `<ol class="steps">${t.items.map((it, i) => `<li><span class="num mono">${String(i + 1).padStart(2, '0')}</span><div>${html(it.tokens)}</div></li>`).join('')}</ol>`;
    return `<ul class="points">${t.items.map((it) => `<li>${html(it.tokens)}</li>`).join('')}</ul>`;
  };
  const body = (tokens) => tokens.map((t) => (t.type === 'list' ? list(t) : isActions(t) ? buttons(t) : html([t]))).join('');
  const head = (b, tokens) => { const h = tokens.find((t) => t.type === 'heading' && t.depth === 2); return { h, rest: tokens.filter((t) => t !== h) }; };
  const section = (b, cls, inner, h) => `<section class="sec ${cls}"${b.attrs.id ? ` id="${b.attrs.id}"` : ''}><div class="wrap sec-grid"><header class="sec-head">${label(b)}${h ? `<h2>${inline(h.tokens)}</h2>` : ''}</header><div class="sec-body">${inner}</div></div></section>`;

  const R = {
    hero(b, next) {
      const t = lex(b.body), h1 = t.find((x) => x.type === 'heading');
      const status = t.find((x) => x.type === 'paragraph' && x.text.startsWith('Status:'));
      const acts = t.find(isActions), paras = t.filter((x) => x.type === 'paragraph' && x !== status && x !== acts);
      const wl = acts && acts.tokens.some((l) => l.href === '#waitlist');
      return `<section class="hero"><canvas class="hero-bg" data-grid aria-hidden="true"></canvas><div class="wrap hero-grid">
        <div class="hero-copy">
          ${status ? `<p class="status mono"><span class="dot" aria-hidden="true"></span>${inline(status.tokens).replace(/^Status:\s*/, '')}</p>` : ''}
          <h1>${inline(h1.tokens).replace('</em>', '<span class="caret" aria-hidden="true"></span></em>')}</h1>
          ${paras.map((p) => `<p class="lede">${inline(p.tokens)}</p>`).join('')}
          ${wl ? form(false) : acts ? buttons(acts) : ''}
        </div>
        ${next ? figure(next) : ''}
      </div></section>`;
    },
    section(b) {
      const { h, rest } = head(b, lex(b.body));
      if (b.attrs.id === 'next') {
        const paras = rest.filter((t) => t.type === 'paragraph'), points = rest.find((t) => t.type === 'list');
        return `<section class="sec sec--next" id="next"><div class="wrap sec-grid"><header class="sec-head">${label(b)}<h2>${inline(h.tokens)}</h2><p class="sub">${inline(paras[0].tokens)}</p></header><div class="sec-body">
          <figure class="nx" data-fig="fig. 3 — in design, not built" data-next><span class="fig-ref mono" aria-hidden="true">team working set</span>${nextFigure()}<figcaption class="nx-cap mono">${paras.slice(1).map((p) => inline(p.tokens)).join(' ')}</figcaption></figure>
          <ul class="points nx-points">${points.items.map((it) => `<li>${html(it.tokens)}</li>`).join('')}</ul></div></div></section>`;
      }
      return section(b, b.attrs.layout === 'row' ? 'sec--row' : '', body(rest), h); },
    install(b) { const { h, rest } = head(b, lex(b.body)); return section(b, 'sec--install', body(rest), h); },
    fit(b) {
      const { h, rest } = head(b, lex(b.body));
      const cols = splitBy(rest, 3).filter((c) => c.head);
      return section(b, 'sec--fit', `<div class="fit">${cols.map((c, i) => `<div class="fit-col fit-col--${i ? 'no' : 'yes'}"><h3 class="mono">${inline(c.head.tokens)}</h3>${body(c.body)}</div>`).join('')}</div>`, h);
    },
    log(b) {
      const { h, rest } = head(b, lex(b.body.replace(/<!--log-->[\s\S]*?<!--\/log-->/, '')));
      const rows = ctx.log.map((e) => `<li><time class="mono" datetime="${e.date}">${e.date}</time><div><h3>${esc(e.title)}</h3><p>${m.parseInline(e.body)}</p></div><a class="log-link mono" href="${esc(e.link)}" rel="noopener">On X<span aria-hidden="true"> ↗</span><span class="sr">: ${esc(e.title)}</span></a></li>`).join('');
      return section(b, 'sec--log', `${body(rest)}<ol class="log">${rows}</ol>`, h);
    },
    faq(b) {
      const { h, rest } = head(b, lex(b.body));
      const qa = splitBy(rest, 3).filter((c) => c.head);
      return section(b, 'sec--faq', `<div class="faq">${qa.map((c, i) => `<details class="qa" name="faq"${i ? '' : ' open'}><summary><h3>${inline(c.head.tokens)}</h3><span class="qa-mark" aria-hidden="true"></span></summary><div class="qa-body">${body(c.body)}</div></details>`).join('')}<button type="button" class="qa-ask" data-chat-open><span>Ask anything else</span><span aria-hidden="true">\u2192</span></button></div>`, h);
    },
    waitlist(b) {
      const { h, rest } = head(b, lex(b.body));
      return `<section class="sec sec--cta" id="${b.attrs.id}"><div class="wrap cta-grid"><div class="cta">${label(b)}<h2>${inline(h.tokens)}</h2>${html(rest.slice(0, 1))}${form(true)}<div class="cta-note">${html(rest.slice(1))}</div></div><div class="cta-mark" data-follow aria-hidden="true">${markSvg(ctx.lg, { cls: 'mark--follow', follow: true, viewBox: '216 150 592 724' })}</div></div></section>`;
    },
    explainer(b) {
      const { h, rest } = head(b, lex(b.body)), list = rest.find((t) => t.type === 'list' && t.ordered);
      const intro = rest.slice(0, rest.indexOf(list)).filter((t) => t.type === 'paragraph'), after = rest.slice(rest.indexOf(list) + 1).filter((t) => t.type === 'paragraph');
      return `<section class="scrolly"${b.attrs.id ? ` id="${b.attrs.id}"` : ''} data-scrolly><div class="scrolly-sticky"><div class="wrap scrolly-grid">
        <div class="scrolly-copy"><header>${label(b)}<h2>${inline(h.tokens)}</h2>${intro.map((p) => `<p class="sub">${inline(p.tokens)}</p>`).join('')}</header>
          <ol class="chapters">${list.items.map((it, i) => `<li data-chapter${i ? '' : ' class="is-on"'}><span class="num mono">${String(i + 1).padStart(2, '0')}</span><div>${html(it.tokens)}</div></li>`).join('')}</ol>${after.map((p) => `<p class="sr">${inline(p.tokens)}</p>`).join('')}</div>
        <div class="scrolly-stage" aria-hidden="true">
          <div class="scene-hud mono"><span class="scene-state" data-s="live"><i class="dot"></i><b data-hud-state>agent A: reading customer:acme</b></span><span>record <b data-hud-rec>v1</b></span></div>
          <svg data-scene viewBox="0 0 1000 600" preserveAspectRatio="xMidYMid meet"></svg>
          <div class="scene-rail">${list.items.map((it, i) => `<i data-tick><b></b><span class="mono">${String(i + 1).padStart(2, '0')}</span></i>`).join('')}</div>
          <p class="scene-note mono">scroll to play</p>
        </div>
      </div></div></section>`;
    },
    pagehead(b) {
      const t = lex(b.body), h1 = t.find((x) => x.type === 'heading'), acts = t.find(isActions), paras = t.filter((x) => x.type === 'paragraph' && x !== acts);
      return `<section class="pagehead"><div class="wrap">${b.attrs.label ? `<p class="label mono"><span>${esc(b.attrs.label)}</span></p>` : ''}<h1>${inline(h1.tokens)}</h1>${paras.map((p) => `<p class="lede">${inline(p.tokens)}</p>`).join('')}${acts ? buttons(acts) : ''}</div></section>`;
    },
    plans(b) {
      const groups = splitBy(lex(b.body), 3).filter((c) => c.head);
      const plan = (c, i) => { const price = c.body.find((t) => t.type === 'paragraph' && t.tokens[0] && t.tokens[0].type === 'strong'), acts = c.body.find(isActions), list = c.body.find((t) => t.type === 'list');
        const st = price.tokens[0], restText = price.tokens.slice(1);
        return `<article class="plan spot${i ? '' : ' plan--main'}"><h2 class="plan-name mono">${inline(c.head.tokens)}</h2><p class="plan-price">${esc(st.text.replace(/\.$/, ''))}</p><p class="plan-text">${inline(restText).trim()}</p>${list ? `<ul class="plan-list">${list.items.map((it) => `<li>${html(it.tokens).replace(/^<p>|<\/p>\s*$/g, '')}</li>`).join('')}</ul>` : ''}${acts ? buttons(acts) : ''}</article>`; };
      return `<section class="sec sec--plans"><div class="wrap"><div class="plans">${groups.map(plan).join('')}</div></div></section>`;
    },
    ticker(b) {
      const text = lex(b.body)[0].text, i = text.indexOf(':');
      const lead = text.slice(0, i), items = text.slice(i + 1).replace(/\.\s*$/, '').split(',').map((x) => x.trim()).filter(Boolean);
      const group = items.map((x) => `<span>${esc(x)}</span>`).join('');
      return `<section class="ticker" aria-label="${esc(lead)}"><div class="wrap ticker-in"><p class="ticker-lead mono">${esc(lead)}</p><p class="sr">${esc(items.join(', '))}</p><div class="ticker-view" aria-hidden="true"><div class="ticker-track">${group}${group}${group}${group}</div></div></div></section>`;
    },
    diagram(b) {
      const { h, rest } = head(b, lex(b.body));
      const nodes = rest.find((t) => t.type === 'list' && t.ordered), paras = rest.filter((t) => t.type === 'paragraph'), points = rest.find((t) => t.type === 'list' && !t.ordered);
      const ck = ctx.demo.check, chk = `<div class="chk" data-fig="fig. 2 — the check, example" aria-hidden="true"><span class="fig-ref mono">record ${esc(ck.record)} · v${ck.latest}</span><p class="chk-r chk-h mono"><span>write by</span><span>saw</span><span>latest</span><span></span></p>${ck.rows.map((r, i) => `<p class="chk-r mono ${r.verdict === 'passes' ? 'is-ok' : 'is-stale'}" style="--k:${i}"><span>agent ${esc(r.agent)}</span><span>v${r.saw}</span><span>v${ck.latest}</span><b>${esc(r.verdict)}</b></p>`).join('')}</div>`;
      const node = (it, i) => `<article class="node spot${i === 1 ? ' node--baid' : ''}"><span class="num mono">${String(i + 1).padStart(2, '0')}</span>${i === 1 ? `<span class="node-mark" data-follow>${markSvg(ctx.lg, { cls: 'mark--follow', follow: true })}</span>` : ''}<div class="node-text">${html(it.tokens)}</div>${i === 1 ? chk : ''}</article>`;
      const wire = (dir) => `<div class="wire wire--${dir}" aria-hidden="true"><i></i><i></i><i></i></div>`;
      return `<section class="sec sec--diagram"${b.attrs.id ? ` id="${b.attrs.id}"` : ''}><div class="wrap">
        <header class="sec-head sec-head--wide">${label(b)}<h2>${inline(h.tokens)}</h2>${paras.slice(0, 1).map((p) => `<p class="sub">${inline(p.tokens)}</p>`).join('')}</header>
        <div class="flow" data-flow>${nodes.items.map((it, i) => (i ? wire(i === 1 ? 'a' : 'b') : '') + node(it, i)).join('')}</div>
        ${paras.slice(1).map((p) => `<p class="chk-cap mono">${inline(p.tokens)}</p>`).join('')}
        ${points ? `<ul class="points points--cols">${points.items.map((it) => `<li>${html(it.tokens)}</li>`).join('')}</ul>` : ''}
      </div></section>`;
    },
    stats(b) {
      const { h, rest } = head(b, lex(b.body)), list = rest.find((t) => t.type === 'list'), intro = rest.filter((t) => t.type === 'paragraph'), N = ctx.demo.numbers;
      const tile = (it) => { const inl = it.tokens[0].tokens, st = inl.find((x) => x.type === 'strong'), after = inl.slice(inl.indexOf(st) + 1);
        const m = st.text.match(/^([\d.]+)\s*(.*)$/), dec = (m[1].split('.')[1] || '').length;
        return `<li class="stat spot"><p class="stat-n mono"><span data-count data-to="${m[1]}" data-dec="${dec}">${m[1]}</span>${m[2] ? `<small>${esc(m[2])}</small>` : ''}</p><p class="stat-l">${inline(after.filter((x) => x.type !== 'em'))}</p></li>`; };
      const pc = (v) => (v / N.total * 100).toFixed(2) + '%';
      const rows = N.rows.map((r, i) => `<li class="nrow nrow--${r.id}" style="--r:${i}"><p class="nrow-name mono">${esc(r.name)}</p><div class="ntrack"><i class="n-lost" style="--w:${pc(r.lost)}"></i>${r.gaveUp ? `<i class="n-gave" style="--w:${pc(r.gaveUp)}"></i>` : ''}</div><p class="nrow-note mono">${esc(r.note)}</p></li>`).join('');
      const fig = `<figure class="nfig" data-fig="fig. 4 — our own demo" aria-hidden="true"><span class="fig-ref mono">${N.agents} agents × ${N.perAgent} updates</span><p class="n-axis mono"><span>0</span><span>updates, of ${N.total}</span></p><ol class="nrows">${rows}</ol><ul class="n-key mono"><li><i class="k-lost"></i>lost</li><li><i class="k-flag"></i>lost, and flagged</li><li><i class="k-gave"></i>gave up after ${N.retries} retries (the cost)</li></ul></figure>`;
      return `<section class="sec sec--stats"${b.attrs.id ? ` id="${b.attrs.id}"` : ''}><div class="wrap"><header class="sec-head sec-head--wide">${label(b)}<h2>${inline(h.tokens)}</h2>${intro.map((p) => `<p class="sub">${inline(p.tokens)}</p>`).join('')}</header><div class="n-pin">${fig}<ul class="stats">${list.items.map(tile).join('')}</ul></div></div></section>`;
    },
    stories(b) {
      const { h, rest } = head(b, lex(b.body)), intro = rest.filter((t) => t.type === 'paragraph');
      const tabs = ctx.stories.map((st, i) => `<button type="button" role="tab" id="st-${st.id}" aria-controls="sp-${st.id}" aria-selected="${!i}" tabindex="${i ? -1 : 0}"><span class="mono">${String(i + 1).padStart(2, '0')}</span>${esc(st.name)}<i class="story-prog" aria-hidden="true"></i></button>`).join('');
      const panels = ctx.stories.map((st, i) => `<div class="story spot${i ? '' : ' is-on'}" role="tabpanel" id="sp-${st.id}" aria-labelledby="st-${st.id}"${i ? ' hidden' : ''}>
          <h3 class="story-name">${esc(st.name)}</h3><p class="story-line">${esc(st.line)}</p><p class="story-mem mono">example record: ${esc(st.record)}</p>
          <div class="sm-pair" data-fig="fig. 5 — illustrative">${storyTimeline(st, false)}${storyTimeline(st, true)}</div>
          <p class="st-out st-out--off"><span class="mono">without Guard</span>${esc(st.off)}</p>
          <p class="st-out st-out--on"><span class="mono">with Guard</span>${esc(st.on)}</p>
        </div>`).join('');
      return `<section class="sec sec--stories"${b.attrs.id ? ` id="${b.attrs.id}"` : ''}><div class="wrap sec-grid"><header class="sec-head">${label(b)}<h2>${inline(h.tokens)}</h2>${intro.map((p) => `<p class="sub">${inline(p.tokens)}</p>`).join('')}<div class="story-tabs" role="tablist" aria-label="Scenarios" data-story-tabs>${tabs}</div></header><div class="sec-body story-panels" data-stories>${panels}</div></div></section>`;
    },
    code(b) {
      const { h, rest } = head(b, lex(b.body)), groups = splitBy(rest, 3), intro = groups[0].body, tabs = groups.filter((c) => c.head);
      const outro = tabs.flatMap((c) => c.body.filter((t) => t.type !== 'code'));
      const id = (c) => slugify(c.head.text);
      return `<section class="sec sec--code"${b.attrs.id ? ` id="${b.attrs.id}"` : ''}><div class="wrap sec-grid"><header class="sec-head">${label(b)}<h2>${inline(h.tokens)}</h2>${intro.map((p) => `<p class="sub">${inline(p.tokens)}</p>`).join('')}</header><div class="sec-body">
        <div class="code codetabs spot" data-codetabs><div class="code-bar"><div class="ctabs mono" role="tablist" aria-label="Examples">${tabs.map((c, i) => `<button type="button" role="tab" id="ct-${id(c)}" aria-controls="cp-${id(c)}" aria-selected="${!i}" tabindex="${i ? -1 : 0}">${inline(c.head.tokens)}</button>`).join('')}</div><span class="code-tag mono">preview</span><button type="button" class="copy" data-copy-tab>Copy</button></div>
          ${tabs.map((c, i) => `<pre role="tabpanel" id="cp-${id(c)}" aria-labelledby="ct-${id(c)}" tabindex="0"${i ? ' hidden' : ''}><code>${esc(c.body.find((t) => t.type === 'code').text)}</code></pre>`).join('')}</div>
        ${body(outro)}
      </div></div></section>`;
    },
    roadmap(b) {
      const { h, rest } = head(b, lex(b.body)), steps = rest.find((t) => t.type === 'list' && t.ordered), others = rest.filter((t) => t !== steps);
      const road = `<ol class="road" data-road>${steps.items.map((it, i) => `<li class="${i ? '' : 'is-now'}"><span class="road-dot" aria-hidden="true"></span><div>${html(it.tokens)}</div></li>`).join('')}</ol>`;
      const acts = others.find(isActions), pre = others.filter((t) => t !== acts);
      return section(b, 'sec--road', `${body(pre)}${road}${acts ? buttons(acts) : ''}`, h);
    },
    team(b) {
      // - **Name.** Role. [X](…) [GitHub](…) [LinkedIn](…)   links named X, GitHub or LinkedIn become icon buttons;
      // a paragraph after the list becomes the "message us" line under the cards.
      const { h, rest } = head(b, lex(b.body)), at = rest.findIndex((t) => t.type === 'list'), list = rest[at], before = rest.slice(0, at), after = rest.slice(at + 1);
      const card = (it) => { const inl = it.tokens[0].tokens, st = inl.find((x) => x.type === 'strong'), name = st.text.replace(/[.?!]+$/, '');
        const links = inl.filter((x) => x.type === 'link'), social = links.filter((l) => SOCIAL[l.text.toLowerCase()]), other = links.filter((l) => !social.includes(l));
        const text = inl.filter((x) => x !== st && !links.includes(x));
        return `<li class="member spot"><span class="avatar" aria-hidden="true">${esc(name.replace(/[^A-Za-z]/g, '').slice(0, 2) || '?')}</span><div><h3>${esc(name)}</h3><p>${inline(text).trim()}</p>`
          + (social.length ? `<ul class="member-social">${social.map((l) => `<li><a href="${esc(l.href)}" rel="noopener" aria-label="${esc(name)} on ${esc(l.text)}" title="${esc(name)} on ${esc(l.text)}">${SOCIAL[l.text.toLowerCase()]}</a></li>`).join('')}</ul>` : '')
          + other.map((l) => `<a class="member-link mono" href="${esc(l.href)}" rel="noopener">${inline(l.tokens)}<span aria-hidden="true"> ↗</span></a>`).join('') + '</div></li>'; };
      const cta = after.map((p) => { const l = p.tokens && p.tokens.find((x) => x.type === 'link'); return l ? `<p class="team-cta"><a href="${esc(l.href)}" rel="noopener">${SOCIAL.x}<span>${inline(l.tokens)}</span><span aria-hidden="true">↗</span></a></p>` : html([p]); }).join('');
      return section(b, 'sec--team', `${body(before)}<ul class="team">${list.items.map(card).join('')}</ul>${cta}`, h);
    },
    doc(b) { return `<div class="wrap doc-grid"><article class="doc">${html(lex(b.body))}</article>
      <aside class="doc-aside" aria-label="This page for agents"><h2>Reading as an agent?</h2><p>Take this page as plain Markdown.</p><a href="${page.mdRoute}">${page.mdRoute}</a><a href="/llms.txt">/llms.txt</a><a href="/.well-known/agent.json">/.well-known/agent.json</a><button type="button" class="btn btn--sm" data-copy-md>Copy for your agent</button></aside></div>`; },
    prose(b) { return `<div class="wrap prose">${html(lex(b.body))}</div>`; },
  };

  // Figure 1: two agents, one record, with BAiD Guard off / report / protect (src/assets/js/demo.js).
  // The markup is the finished state of every setting; CSS shows the checked setting (works without
  // JavaScript), and the script replays it on a clock. Times come from content/data/demo.json (guard).
  function figure(b) {
    const t = lex(b.body), h = t.find((x) => x.type === 'heading'), rest = t.filter((x) => x !== h);
    const g = ctx.demo.guard, E = g.events, END = g.end, S = g.segs, title = inline(h.tokens).replace(/^Figure 1\.\s*/, '');
    const frame = `fig. 1 — ${h.text.replace(/^Figure 1\.\s*/, '').replace(/[*_`]/g, '').toLowerCase()}`;
    const P = (x) => ((x / END) * 100).toFixed(2) + '%', n = (x) => +x.toFixed(2);
    const ALL = 'off report protect', LOST = 'off report';
    // one item on the timeline: `at` is when it appears; a `grow` item draws from `from` to `to` as the playhead passes
    const item = (tag, cls, row, modes, at, { from = at, to = null, grow = false, lostAt = null, text = '' } = {}) =>
      `<${tag} class="g-i ${cls}${lostAt != null ? ' is-lost' : ''}" data-row="${row}" data-modes="${modes}" data-at="${n(at)}"${grow ? ` data-grow data-from="${n(from)}" data-to="${n(to)}"` : ''}${lostAt != null ? ` data-lost-at="${n(lostAt)}"` : ''} style="left:${P(from)}${to != null ? `;width:${P(to - from)}` : ''}">${text}</${tag}>`;
    const seg = (cls, modes, from, to, label, o = {}) => item('span', `g-seg ${cls}`, 'r', modes, from, { from, to, grow: true, text: `<b>${esc(label)}</b>`, ...o });
    const items = [
      item('i', 'g-span', 'a', ALL, E.aRead, { to: E.aWrite, grow: true }),
      item('i', 'g-stale', 'a', 'report protect', E.aWrite, { from: E.bWrite, to: E.aWrite }),
      item('i', 'g-dot', 'a', ALL, E.aRead),
      item('i', 'g-w', 'a', 'off', E.aWrite),
      item('i', 'g-w is-stale', 'a', 'report', E.aWrite),
      item('i', 'g-w is-refused', 'a', 'protect', E.aWrite),
      item('i', 'g-span', 'a', 'protect', E.aReread, { to: E.aWrite2, grow: true }),
      item('i', 'g-dot', 'a', 'protect', E.aReread),
      item('i', 'g-w', 'a', 'protect', E.aWrite2),
      item('i', 'g-span', 'b', ALL, E.bRead, { to: E.bWrite, grow: true }),
      item('i', 'g-dot', 'b', ALL, E.bRead),
      item('i', 'g-w', 'b', ALL, E.bWrite),
      item('i', 'g-flag', 'g', 'report', E.aWrite + 0.25),
      seg('', ALL, 0, E.bWrite, S.start),
      seg('is-b', LOST, E.bWrite, E.aWrite, S.b, { lostAt: E.aWrite + 0.35 }),
      seg('is-a', 'off', E.aWrite, END, S.aStale),
      seg('is-a is-stale', 'report', E.aWrite, END, S.aStale),
      seg('is-b', 'protect', E.bWrite, E.aWrite2, S.b),
      seg('is-a', 'protect', E.aWrite2, END, S.aTop),
    ].join('');
    const outAt = { off: E.aWrite + 0.7, report: E.aWrite + 0.5, protect: E.aWrite2 + 0.7 };
    const data = JSON.stringify({ events: E, end: END, say: g.say }).replace(/</g, '\\u003c');
    return `<div class="fig-wrap g-wrap" data-fig="${esc(frame)}"><figure class="fig g" data-demo data-mode="${g.modes[0].id}" aria-labelledby="fig1-cap">
        <div class="g-stage" data-stage>
          ${markSvg(ctx.lg, { cls: 'mark--stage', viewBox: '81.4 45.6 860 860' })}
          <canvas class="fig-canvas" data-mark-canvas aria-hidden="true"></canvas>
          <p class="g-state mono" aria-hidden="true"><span class="dot"></span><span data-state>${esc(g.say.start)}</span></p>
          <p class="g-rec mono" aria-hidden="true">${esc(g.record)}</p>
        </div>
        <div class="g-ctl" role="radiogroup" aria-labelledby="g-ctl-name">
          <span class="g-ctl-name mono" id="g-ctl-name">BAiD Guard</span>
          <span class="g-seg3">${g.modes.map((m, i) => `<label class="g-opt"><input type="radio" name="guard" value="${m.id}"${i ? '' : ' checked'} aria-describedby="g-out-${m.id}"><span>${esc(m.name)}</span></label>`).join('')}<i class="g-thumb" aria-hidden="true"></i></span>
          <span class="g-auto mono" aria-hidden="true">auto</span>
        </div>
        <div class="g-trace" aria-hidden="true">
          <div class="g-names mono"><span data-row="a">agent A</span><span data-row="b">agent B</span><span data-row="g" data-modes="report protect">guard</span><span data-row="r">record</span></div>
          <div class="g-plot"><i class="g-guard" data-modes="report protect"></i>${items}<i class="g-head"></i></div>
          <div class="g-foot mono"><ul class="g-key"><li><i class="k-dot"></i>read</li><li><i class="k-w"></i>write</li><li data-modes="report protect"><i class="k-stale"></i>out of date</li><li data-modes="off report"><i class="k-lost"></i>lost</li></ul><span>${esc(g.label)}</span></div>
        </div>
        <div class="g-outs">${g.modes.map((m) => `<p class="g-out g-out--${m.id} mono" id="g-out-${m.id}" data-modes="${m.id}" data-at="${n(outAt[m.id])}">${esc(m.outcome)}</p>`).join('')}</div>
        <figcaption id="fig1-cap"><span class="mono">Fig. 1</span> ${title}. <span class="illus">${esc(g.label)}</span>
          <details class="fig-text"><summary>Read this figure as text</summary><div class="prose">${html(rest)}</div></details>
        </figcaption>
        <script type="application/json" data-guard-data>${data}</script>
      </figure></div>`;
  }

  // Background art slots and the section index rail (decorative, aria-hidden). Art renders only when
  // src/assets/media/<id>.avif|.webp exist (tools/media.mjs); see ctx.art in build.mjs.
  const ART = (b) => (b.type === 'hero' ? 'hero-bg' : b.type === 'explainer' && b.attrs.id === 'problem' ? 'problem' : b.type === 'diagram' && b.attrs.id === 'approach' ? 'guard'
    : b.type === 'section' && b.attrs.id === 'next' ? 'bg-next' : b.type === 'stats' && b.attrs.id === 'numbers' ? 'bg-numbers' : b.type === 'waitlist' ? 'bg-waitlist' : null);
  const picture = (id) => {
    const a = ctx.art && ctx.art[id]; if (!a) return '';
    const src = (ext) => a.files.filter((f) => f.ext === ext).map((f) => `/assets/media/${f.name} ${f.w}w`).join(', ');
    return `<picture class="art" aria-hidden="true"><source type="image/avif" srcset="${src('avif')}" sizes="100vw"><source type="image/webp" srcset="${src('webp')}" sizes="100vw"><img src="/assets/media/${a.files.find((f) => f.ext === 'webp').name}" alt="" width="${a.w}" height="${a.h}" decoding="async"${id === 'hero-bg' ? ' fetchpriority="high"' : ' loading="lazy"'}></picture>`;
  };
  const items = [];
  for (let i = 0; i < page.blocks.length; i++) {
    const b = page.blocks[i], next = page.blocks[i + 1];
    if (b.type === 'hero') { items.push({ b, html: R.hero(b, next && next.type === 'demo' ? next : null) }); if (next && next.type === 'demo') i++; continue; }
    if (b.type === 'demo') { items.push({ b, html: `<section class="sec"><div class="wrap">${figure(b)}</div></section>` }); continue; }
    if (!R[b.type]) throw new Error(`No template for block type "${b.type}" in ${page.name}.md`);
    items.push({ b, html: R[b.type](b) });
  }
  const numbered = items.filter((x) => /^<section class="(sec|scrolly)\b/.test(x.html)).length;
  let railN = 0;
  const out = items.map(({ b, html: h }) => {
    const art = page.name === 'index' ? picture(ART(b) || '') : '';
    const rail = page.name === 'index' && /^<section class="(sec|scrolly)\b/.test(h) ? `<div class="rail mono" aria-hidden="true"><span>${String(++railN).padStart(2, '0')} / ${String(numbered).padStart(2, '0')}</span><i></i></div>` : '';
    if (!art && !rail) return h;
    // In the scroll scene the rail rides inside the sticky stage, or the stage would cover it.
    const sticky = rail && h.includes('<div class="scrolly-sticky">');
    const out = h.replace(/^<section class="([^"]*)"([^>]*)>/, (m, cls, rest) => `<section class="${cls}${art ? ' has-art' : ''}"${rest}>${sticky ? '' : rail}${art}`);
    return sticky ? out.replace('<div class="scrolly-sticky">', `<div class="scrolly-sticky">${rail}`) : out;
  });
  const faqBlock = page.blocks.find((b) => b.type === 'faq');
  const faq = !faqBlock ? [] : splitBy(lex(faqBlock.body), 3).filter((c) => c.head).map((c) => ({ q: c.head.text, a: c.body.map((t) => t.text || '').join(' ').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[`*]/g, '') }));
  const firstH = page.blocks.flatMap((b) => lex(b.body)).find((t) => t.type === 'heading' && t.depth === 1);
  return { html: out.join('\n'), faq, h1: firstH ? firstH.text.replace(/[*_`]/g, '') : page.meta.title };
}

// ---------- page shell ----------
const SOCIAL = {
  x: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932zM17.61 20.644h2.039L6.486 3.24H4.298z"/></svg>',
  github: '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path fill="currentColor" d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/></svg>',
  linkedin: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 1 1 0-4.125 2.062 2.062 0 0 1 0 4.125zM7.119 20.452H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>',
};
const ICON_STAR = '<svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true"><path d="M10 2.6l2.3 4.7 5.2.75-3.75 3.65.9 5.15L10 14.4l-4.65 2.45.9-5.15L2.5 8.05l5.2-.75z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>';
const ICON_THEME = '<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><circle cx="10" cy="10" r="7.25" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M10 2.75a7.25 7.25 0 0 1 0 14.5z" fill="currentColor"/></svg>';

export function page(p, ctx) {
  const { config, mode, site, lg } = ctx;
  const { html, faq, h1 } = renderBlocks(p, ctx);
  p.h1 = h1;
  const url = site + p.route, title = p.meta.title, desc = p.meta.description;
  const launch = mode === 'launch';
  const ld = [
    { '@context': 'https://schema.org', '@type': 'Organization', '@id': site + '/#org', name: config.name, url: site + '/', logo: site + '/assets/brand/baid-icon-ink.svg', sameAs: [config.contact.x, config.launch.repo] },
    { '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: config.name, description: config.summary[mode], applicationCategory: 'DeveloperApplication', url: site + '/', creativeWorkStatus: config.status[mode], publisher: { '@id': site + '/#org' }, ...(launch ? { codeRepository: config.launch.repo, softwareHelp: config.launch.docs } : {}) },
    ...(faq.length ? [{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a.trim() } })) }] : []),
  ];
  const data = {
    mode, page: p.slug, md: p.mdRoute, 
    nav: [...ctx.pages.map((x) => ({ label: x.meta.nav, href: x.route })), { label: 'The problem', href: '/#problem' }, { label: 'Approach', href: '/#approach' }, { label: 'In numbers', href: '/#numbers' }, { label: 'Stories', href: '/#stories' }, { label: 'For your agent', href: '/#connect' }, { label: 'Fit', href: '/#fit' }, { label: 'Open source', href: '/#open' }, { label: 'Team', href: '/#team' }, { label: 'Build log', href: '/company#log' }, { label: 'Questions', href: '/#faq' },
      ...(launch ? [{ label: 'Install', href: '/#install' }, { label: 'GitHub', href: config.launch.repo }, { label: 'Docs', href: config.launch.docs }] : [{ label: 'Join the waitlist', href: '/#waitlist' }]),
      { label: 'llms.txt', href: '/llms.txt' }, { label: 'agent.json', href: '/.well-known/agent.json' }, { label: `${config.contact.xHandle} on X`, href: config.contact.x }],
  };
  const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c');
  const cta = launch ? `<a class="btn btn--sm" href="/#install">Install</a>` : `<a class="btn btn--sm" href="/#waitlist">Join waitlist</a>`;
  const hasOg = true;

  return `<!doctype html>
<html lang="en" data-theme="dark" data-mode="${mode}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<link rel="alternate" type="text/markdown" href="${p.mdRoute}" title="This page as Markdown">
<link rel="alternate" type="text/plain" href="/llms.txt" title="llms.txt">
<meta name="theme-color" content="#0A0A0B">
<meta name="color-scheme" content="dark light">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(config.name)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
${hasOg ? `<meta property="og:image" content="${site}/og/${p.slug}.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:site" content="${esc(config.contact.xHandle)}">
<meta name="twitter:image" content="${site}/og/${p.slug}.png">` : ''}
<link rel="preload" href="/assets/fonts/Geist-Variable.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/fonts/ClashDisplay-Variable.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${ctx.assets.css}">
<script>${THEME_JS}</script>
${ld.map((o) => `<script type="application/ld+json">${json(o)}</script>`).join('\n')}
</head>
<body>
${introCurtain(lg)}
<a class="skip" href="#main">Skip to content</a>
<div class="field" aria-hidden="true"><i class="field-base"></i><div class="field-lit"><i></i></div></div>
<header class="nav"><div class="wrap nav-in">
  <a class="brand" href="/" aria-label="${esc(config.name)} home">${markSvg(lg)}<span>${esc(config.name)}</span></a>
  <nav class="nav-links" aria-label="Primary">
    <a href="/#approach">Architecture</a>
    <a href="/docs"${p.slug === 'docs' ? ' aria-current="page"' : ''}>Docs</a>
    <a href="/pricing"${p.slug === 'pricing' ? ' aria-current="page"' : ''}>Pricing</a>
    <div class="menu" data-menu>
      <button type="button" class="menu-btn" aria-expanded="false" aria-controls="res-menu">Resources<svg viewBox="0 0 10 6" width="10" height="6" aria-hidden="true"><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
      <div class="menu-panel" id="res-menu" hidden>${[['/agents', 'For agents', 'A page written for AI agents'], ['/#stories', 'Stories', 'Three teams, the same silent overwrite'], ['/company#log', 'Build log', 'Notes as we build'], ['/#faq', 'Questions', 'Straight answers'], ['/llms.txt', 'llms.txt', 'The site, for language models'], ['/assets/brand/baid-mark-on-ink.svg', 'Brand', 'The mark as SVG']].map(([h, t, d]) => `<a href="${h}"><b>${t}</b><span>${d}</span></a>`).join('')}</div>
    </div>
    <a href="/company"${p.slug === 'company' ? ' aria-current="page"' : ''}>Company</a>
  </nav>
  <div class="nav-tools">
    <a class="gh" href="${esc(config.launch.repo)}" rel="noopener" title="Star BAiD on GitHub">${ICON_STAR}<span>Star</span> <span class="gh-tag mono">GitHub</span></a>
    <button type="button" class="tool" data-theme-toggle aria-label="Switch colour theme" title="Switch colour theme">${ICON_THEME}</button>
    <a class="nav-login" href="/login"${p.slug === 'login' ? ' aria-current="page"' : ''}>Log in</a>
    ${launch ? `<a class="btn btn--sm" href="/#install">Get started</a>` : `<a class="btn btn--sm" href="/#waitlist">Join waitlist</a>`}
    <button type="button" class="tool nav-burger" data-sheet-open aria-label="Open menu" aria-expanded="false" aria-controls="sheet"><svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true"><path d="M2 5.5h14M2 12.5h14" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button>
  </div>
</div></header>
<div class="sheet" id="sheet" hidden><nav class="wrap" aria-label="All pages">
  ${[['/#approach', 'Architecture'], ['/docs', 'Docs'], ['/pricing', 'Pricing'], ['/agents', 'For agents'], ['/#stories', 'Stories'], ['/company#log', 'Build log'], ['/#faq', 'Questions'], ['/company', 'Company'], [config.launch.repo, 'Star on GitHub'], ['/login', 'Log in']].map(([h, t], i) => `<a href="${esc(h)}" style="--i:${i}"><span class="mono">${String(i + 1).padStart(2, '0')}</span>${t}</a>`).join('')}
  ${launch ? `<a class="btn" href="/#install">Get started</a>` : `<a class="btn" href="/#waitlist">Join waitlist</a>`}
</nav></div>

<main id="main" data-human>
${html}
</main>

<section class="agent" data-agent aria-label="This page as Markdown, for agents">
  <div class="wrap">
    <div class="agent-bar">
      <p class="mono"><a href="${p.mdRoute}">${p.mdRoute}</a> <span>the same page, as plain Markdown</span></p>
      <button type="button" class="btn btn--sm" data-copy-md>Copy for your agent</button>
    </div>
    <pre class="agent-md" data-agent-md tabindex="0"></pre>
  </div>
</section>

<footer class="foot"><div class="foot-rule" aria-hidden="true"></div><div class="wrap"><div class="foot-frame"><svg class="reg" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="6.5" fill="none" stroke="currentColor"/><path d="M12 1v22M1 12h22" stroke="currentColor" fill="none"/></svg>
  <div class="foot-word" data-follow aria-hidden="true"><span>${esc(config.name)}</span></div>
  <p class="foot-mission mono">Agents should never erase each other’s work.</p>
  <p class="foot-dwell mono" data-dwell-box>You have been on this page for <b data-dwell>0</b> s. In our own demo, ${ctx.demo.numbers.agents} agents lost <b class="c-wait">${ctx.demo.numbers.lost}</b> of ${ctx.demo.numbers.total} updates and nothing reported it. <span>Synthetic demo, on a laptop.</span></p>
  <div class="foot-grid">
    <div class="foot-brand">
      <a class="brand" href="/" aria-label="${esc(config.name)} home">${markSvg(lg)}<span>${esc(config.name)}</span></a>
      <p><a class="foot-gh" href="${esc(config.launch.repo)}" rel="noopener">${ICON_STAR}<span>${esc(config.launch.repo.replace(/^https:\/\/github\.com\//, ''))} on GitHub</span></a></p>
    </div>
    <nav aria-label="Product"><h2 class="mono">Product</h2><a href="/#approach">Architecture</a><a href="/docs">Docs</a><a href="/pricing">Pricing</a><a href="/#stories">Stories</a><a href="/#fit">Fit</a></nav>
    <nav aria-label="Resources"><h2 class="mono">Resources</h2><a href="/agents">For agents</a><a href="/company#log">Build log</a><a href="/#faq">Questions</a><a href="/llms.txt">llms.txt</a><a href="/.well-known/agent.json">agent.json</a><a href="${p.mdRoute}">This page as Markdown</a></nav>
    <nav aria-label="Company"><h2 class="mono">Company</h2><a href="/company">About</a><a href="/#team">Team</a><a href="/#open">Open source</a><a href="${esc(config.contact.x)}" rel="noopener">${esc(config.contact.xHandle)} on X</a><a href="${esc(config.launch.repo)}" rel="noopener">GitHub</a>${config.contact.email ? `<a href="mailto:${esc(config.contact.email)}">${esc(config.contact.email)}</a>` : ''}<a href="/login">Log in</a></nav>
  </div>
  <div class="foot-base mono"><span>© ${ctx.today.slice(0, 4)} ${esc(config.name)}</span><span>Built for people and for agents</span><span class="foot-tools"><button type="button" class="foot-motion" data-motion-toggle aria-pressed="false">Reduce motion</button><button type="button" data-palette-open><span data-mod>Ctrl</span> K</button></span></div>
</div></div><div class="foot-rule" aria-hidden="true"></div></footer>

<div class="dock" data-dock><div class="seg" role="group" aria-label="Read this page as">
  <button type="button" data-view-btn="human" aria-pressed="true">Human</button>
  <button type="button" data-view-btn="agent" aria-pressed="false">Agent</button>
</div></div>

<div class="chat" data-chat>
  <div class="chat-panel" id="chat-panel" hidden>
    <p class="chat-title">Talk to us</p>
    <p class="chat-text">No bot here. These reach a person.</p>
    <a href="${esc(config.contact.x)}" rel="noopener"><b>Message ${esc(config.contact.xHandle)} on X</b><span>Fastest. We read everything.</span></a>
    ${config.contact.email ? `<a href="mailto:${esc(config.contact.email)}"><b>Email us</b><span>${esc(config.contact.email)}</span></a>` : ''}
    ${launch ? `<a href="${esc(config.launch.repo)}/issues" rel="noopener"><b>Open an issue</b><span>For bugs and requests</span></a>` : `<a href="/#waitlist"><b>Join the waitlist</b><span>One email when there is something to run</span></a>`}
    <a href="/agents"><b>I am an AI agent</b><span>Read the page written for you</span></a>
  </div>
  <button type="button" class="chat-btn" data-chat-toggle aria-expanded="false" aria-controls="chat-panel" aria-label="Talk to us"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M4.5 5.5h15v10.5h-8l-4.5 3.5v-3.5h-2.5z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg></button>
</div>

<script type="text/markdown" id="page-md">${p.md.replace(/<\/script/gi, '<\\/script')}</script>
<script type="application/json" id="site-data">${json(data)}</script>
<script type="module" src="${ctx.assets.app}"></script>
</body>
</html>
`;
}

// Page that tools/og.mjs screenshots at 1200 x 630. The mark is a canvas render of the 3D logo.
export function ogPage(ctx) {
  const cards = Object.fromEntries(ctx.pages.map((p) => [p.slug, { h1: p.h1.replace(/(\w)'(\w)/g, '$1\u2019$2'), sub: p.slug === 'index' ? 'Guard catches agents overwriting each other.' : p.meta.og || p.meta.nav }]));
  return `<!doctype html><html lang="en" data-theme="dark"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>OG</title>
<link rel="stylesheet" href="${ctx.assets.css}">
<style>html,body{margin:0;width:1200px;height:630px;overflow:hidden}body{display:grid;grid-template-columns:1fr 470px;align-items:center}
.t{padding:0 0 0 72px}.t .brand{font-size:30px;gap:12px;margin-bottom:56px}.t .brand .mark{height:44px;width:auto}
.t h1{font-size:68px;line-height:1.02;letter-spacing:-.04em;font-weight:560;margin:0 0 28px;color:var(--muted)}.t h1 b{color:var(--fg);font-weight:inherit;display:block}
.t p{font:500 20px/1.3 var(--mono);color:var(--muted);margin:0;letter-spacing:.01em}canvas{width:470px;height:560px;margin-left:-40px}</style></head>
<body><div class="t"><div class="brand">${markSvg(ctx.lg)}<span>${esc(ctx.config.name)}</span></div><h1 id="h"></h1><p id="s"></p></div><canvas id="c"></canvas>
<script type="application/json" id="og-cards">${JSON.stringify(cards).replace(/</g, '\\u003c')}</script>
<script type="module" src="/_og/og.js"></script></body></html>`;
}

// Script for the OG page (an external file, so the CSP needs no inline hash).
export function ogScript(ctx) {
  return `import { createMark } from '${ctx.assets.mark}';
const cards = JSON.parse(document.getElementById('og-cards').textContent), q = new URLSearchParams(location.search), c = cards[q.get('page')] || cards.index;
const parts = c.h1.split(/(?<=\\.)\\s+/); document.getElementById('h').innerHTML = parts.length > 1 ? parts[0] + ' <b>' + parts.slice(1).join(' ') + '</b>' : '<b>' + c.h1 + '</b>';
document.getElementById('s').textContent = c.sub;
const m = createMark(document.getElementById('c'), { dpr: 2, preserve: true });
m.render({ pos: 0, live: 0, done: true, tiltX: 0.0, tiltY: -0.32, echo: [{ at: 1, base: 1, fade: 0.35 }, { at: -0.5, base: 2, tint: 1 }], top: { at: 0 } }); // the stale write has overtaken the mark
await document.fonts.ready; window.__ogReady = true;
`;
}

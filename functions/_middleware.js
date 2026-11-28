// Runs on the page routes and /api/* only (public/_routes.json, written by src/build.mjs);
// fonts, images, scripts and the .md files themselves are served straight from the static files.
// It does what static hosting cannot, the same as server.mjs does locally:
//   - a request with Accept: text/markdown gets the page's Markdown twin (/agents -> /agents.md)
//   - every page says where that twin is, with a Link header, and varies on Accept
import { getCSP, BASE_HEADERS, HSTS, wantsMarkdown } from '../src/headers.mjs';

export async function onRequest({ request, next, env }) {
  const url = new URL(request.url);
  if (url.pathname.startsWith('/api/') || (request.method !== 'GET' && request.method !== 'HEAD')) return next();

  const route = url.pathname.replace(/\/+$/, '') || '/';
  const md = route === '/' ? '/index.md' : `${route}.md`;

  if (wantsMarkdown(request.headers.get('Accept') || '')) {
    const twin = await env.ASSETS.fetch(new URL(md, url));
    if (twin.ok) {
      const res = new Response(request.method === 'HEAD' ? null : twin.body, twin);
      res.headers.set('Content-Type', 'text/markdown; charset=utf-8');
      res.headers.set('Access-Control-Allow-Origin', '*');
      res.headers.set('Vary', 'Accept');
      return res;
    }
  }

  const page = await next();
  if (!(page.headers.get('Content-Type') || '').includes('text/html')) return page;
  const res = new Response(page.body, page);
  for (const [k, v] of Object.entries(BASE_HEADERS)) res.headers.set(k, v);
  res.headers.set('Content-Security-Policy', await getCSP());
  res.headers.set('Strict-Transport-Security', HSTS);
  res.headers.append('Vary', 'Accept');
  if (page.status === 200) res.headers.set('Link', `<${md}>; rel="alternate"; type="text/markdown"`);
  return res;
}

// POST /api/subscribe: add an email to the waitlist, stored in Cloudflare D1.
// The D1 database is bound as DB (wrangler.toml); its table is created by migrations/0001_subscribers.sql.
// Validation is shared with the local server: src/waitlist-schema.mjs.
// GET answers with the fields, so an agent can discover how to use it (the same as server.mjs).
import { parseWaitlist, waitlistInfo } from '../../src/waitlist-schema.mjs';

const json = (status, body, headers = {}) => new Response(JSON.stringify(body) + '\n', {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers },
});

export async function onRequestPost({ request, env }) {
  const type = request.headers.get('Content-Type') || '';
  const isForm = type.includes('application/x-www-form-urlencoded');
  // A plain HTML form (JavaScript off) goes back to the page; everything else gets JSON.
  const done = () => (isForm && (request.headers.get('Accept') || '').includes('text/html')
    ? new Response(null, { status: 303, headers: { Location: '/?joined=1#waitlist' } })
    : json(200, { ok: true }));

  const raw = await request.text();
  if (raw.length > 10000) return json(413, { ok: false, error: 'Body is too large.' });
  const { entry, spam, error } = parseWaitlist(raw, type);
  if (error) return json(400, { ok: false, error });
  if (spam) return done();

  if (!env.DB) return json(503, { ok: false, error: 'The waitlist is not connected yet. Please try again later.' });
  try {
    // The same email twice is fine: it is stored once, and the second sign-up still says ok.
    await env.DB.prepare(
      'INSERT INTO subscribers (email, role, use_case, submitted_by, agent) VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT(email) DO NOTHING',
    ).bind(entry.email, entry.role ?? null, entry.use_case ?? null, entry.submitted_by, entry.agent ?? null).run();
  } catch (err) {
    console.error('subscribe: D1 insert failed', err);
    return json(500, { ok: false, error: 'Could not save that right now. Please try again in a minute.' });
  }
  return done();
}

export function onRequest({ request }) {
  if (request.method === 'GET' || request.method === 'HEAD') return json(200, waitlistInfo());
  return json(405, { ok: false, error: 'Use POST.' }, { Allow: 'GET, POST' });
}

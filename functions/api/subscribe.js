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
  // A plain HTML form (JavaScript off) goes back to the page, on success and on failure; everything else gets JSON.
  const html = isForm && (request.headers.get('Accept') || '').includes('text/html');
  const back = (q) => new Response(null, { status: 303, headers: { Location: `/?${q}=1#waitlist` } });
  const done = () => (html ? back('joined') : json(200, { ok: true }));
  const fail = (status, error) => (html ? back('join_error') : json(status, { ok: false, error }));

  let raw;
  try { raw = await request.text(); } catch (err) { console.error('subscribe: could not read the body:', err && err.message); return fail(400, 'Could not read the request.'); }
  if (raw.length > 10000) return fail(413, 'Body is too large.');
  const { entry, spam, error } = parseWaitlist(raw, type);
  if (error) return fail(400, error);
  if (spam) return done();

  if (!env.DB) { console.error('subscribe: no D1 binding named DB'); return fail(503, 'The waitlist is not connected yet. Please try again later.'); }
  try {
    // The same email twice is fine: it is stored once, and the second sign-up still says ok.
    await env.DB.prepare(
      'INSERT INTO subscribers (email, role, use_case, submitted_by, agent) VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT(email) DO NOTHING',
    ).bind(entry.email, entry.role ?? null, entry.use_case ?? null, entry.submitted_by, entry.agent ?? null).run();
  } catch (err) {
    // Log the reason (never the email). "no such table" means the migration in migrations/ was not applied.
    console.error('subscribe: D1 insert failed:', err && err.message, /no such table/i.test(String(err && err.message)) ? '(apply migrations/0001_subscribers.sql)' : '');
    return fail(500, 'Could not save that right now. Please try again in a minute.');
  }
  return done();
}

export function onRequest({ request }) {
  if (request.method === 'GET' || request.method === 'HEAD') return json(200, waitlistInfo());
  return json(405, { ok: false, error: 'Use POST.' }, { Allow: 'GET, POST' });
}

// Run: npm test. Covers the two pieces of server logic that also run in production
// (functions/api/subscribe.js and functions/_middleware.js share them).
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseWaitlist } from '../src/waitlist-schema.mjs';
import { wantsMarkdown } from '../src/headers.mjs';

test('parseWaitlist: JSON, form posts, honeypot and bad input', () => {
  assert.deepEqual(parseWaitlist('{"email":" A@B.co "}', 'application/json'), { entry: { email: 'a@b.co', submitted_by: 'human' } });
  assert.equal(parseWaitlist('email=x%40y.io&submitted_by=agent', 'application/x-www-form-urlencoded').entry.submitted_by, 'agent');
  assert.equal(parseWaitlist('{"email":"a@b.co","submitted_by":"root"}').entry.submitted_by, 'human');
  assert.deepEqual(parseWaitlist('{"email":"a@b.co","company_site":"x"}'), { spam: true });
  assert.match(parseWaitlist('{}').error, /email/);
  assert.match(parseWaitlist('{"email":"not-an-email"}').error, /valid/);
  assert.match(parseWaitlist('[1]').error, /object/);
  assert.match(parseWaitlist('{oops').error, /JSON/);
  assert.match(parseWaitlist(JSON.stringify({ email: 'a@b.co', role: 'x'.repeat(81) })).error, /too long/);
});

test('wantsMarkdown: only when Markdown is preferred over HTML', () => {
  assert.equal(wantsMarkdown('text/markdown'), true);
  assert.equal(wantsMarkdown('text/markdown, text/html;q=0.5'), true);
  assert.equal(wantsMarkdown('text/html,application/xhtml+xml,*/*;q=0.8'), false);
  assert.equal(wantsMarkdown('text/html, text/markdown;q=0.9'), false);
  assert.equal(wantsMarkdown('text/markdown;q=0'), false);
  assert.equal(wantsMarkdown(''), false);
});

test('CSP allows exactly the inline scripts we ship, by hash', async () => {
  const { createHash } = await import('node:crypto');
  const { getCSP } = await import('../src/headers.mjs');
  const { THEME_JS, THEME_404_JS } = await import('../src/inline.mjs');
  const csp = await getCSP();
  for (const js of [THEME_JS, THEME_404_JS]) assert.ok(csp.includes(`'sha256-${createHash('sha256').update(js).digest('base64')}'`));
  assert.ok(!/script-src[^;]*'unsafe-inline'/.test(csp));
});

test('motion ignores the OS reduced-motion setting (owner decision; the footer switch is the opt-out)', async () => {
  const fs = await import('node:fs');
  const src = fs.readdirSync('src/assets/js').map((f) => fs.readFileSync(`src/assets/js/${f}`, 'utf8')).join('\n') + fs.readFileSync('src/assets/css/site.css', 'utf8');
  assert.ok(!/matchMedia\(\s*['"]\(prefers-reduced-motion/.test(src.replace(/\/\/.*$/gm, '')), 'no code may read prefers-reduced-motion');
  assert.match(fs.readFileSync('src/assets/js/scroll.js', 'utf8'), /respectReducedMotion:\s*false/, 'Lenis must not follow the OS setting');
});

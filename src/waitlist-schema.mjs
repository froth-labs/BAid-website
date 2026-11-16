// Single definition of the waitlist form. Used by the local server (server.mjs), the Cloudflare
// function (functions/api/subscribe.js), and the build (agent.json and the field table on /agents).
export const WAITLIST_FIELDS = [
  { name: 'email', type: 'string', required: true, max: 254, notes: "Your human's email address." },
  { name: 'role', type: 'string', required: false, max: 80, notes: 'For example "engineer", "platform engineer" or "founder".' },
  { name: 'use_case', type: 'string', required: false, max: 500, notes: 'One or two sentences on what their agent does and where its memory lives. Up to 500 characters.' },
  { name: 'submitted_by', type: 'string', required: false, max: 10, notes: 'Set to `"agent"` when you submit for a human. Defaults to `"human"`.' },
  { name: 'agent', type: 'string', required: false, max: 80, notes: 'Your name, for example "Claude Code".' },
];

export const WAITLIST_PATH = '/api/subscribe';

// What a GET on the endpoint answers, so an agent can discover how to use it.
export const waitlistInfo = () => ({
  endpoint: WAITLIST_PATH, method: 'POST', content_type: 'application/json',
  consent: "Submit only with your human's agreement, using their real email address.",
  fields: WAITLIST_FIELDS.map(({ name, type, required, notes }) => ({ name, type, required, notes: notes.replace(/`/g, '') })),
});

// Parse a request body (JSON or a plain HTML form post) into a clean entry.
// Returns { entry } on success, { spam: true } for the honeypot, or { error } with a message for the caller.
export function parseWaitlist(raw, contentType = '') {
  const isForm = contentType.includes('application/x-www-form-urlencoded');
  let b;
  try { b = isForm ? Object.fromEntries(new URLSearchParams(raw)) : JSON.parse(raw || '{}'); } catch { return { error: 'Body must be JSON, for example {"email":"person@example.com"}.' }; }
  if (!b || typeof b !== 'object' || Array.isArray(b)) return { error: 'Body must be a JSON object.' };
  if (b.company_site) return { spam: true }; // honeypot: bots fill it, people never see it
  const entry = {};
  for (const f of WAITLIST_FIELDS) {
    const v = b[f.name] == null ? '' : String(b[f.name]).trim();
    if (!v) { if (f.required) return { error: `Missing required field: ${f.name}.` }; continue; }
    if (v.length > f.max) return { error: `Field ${f.name} is too long (max ${f.max} characters).` };
    entry[f.name] = v;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(entry.email)) return { error: 'email is not a valid address.' };
  entry.email = entry.email.toLowerCase();
  entry.submitted_by = entry.submitted_by === 'agent' ? 'agent' : 'human';
  return { entry };
}

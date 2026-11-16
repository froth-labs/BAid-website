// Single definition of the waitlist form. Used by the server (validation and GET response),
// the build (agent.json and the field table on /agents) and nothing else.
export const WAITLIST_FIELDS = [
  { name: 'email', type: 'string', required: true, max: 254, notes: "Your human's email address." },
  { name: 'role', type: 'string', required: false, max: 80, notes: 'For example "engineer", "platform engineer" or "founder".' },
  { name: 'use_case', type: 'string', required: false, max: 500, notes: 'One or two sentences on what their agent does and where its memory lives. Up to 500 characters.' },
  { name: 'submitted_by', type: 'string', required: false, max: 10, notes: 'Set to `"agent"` when you submit for a human. Defaults to `"human"`.' },
  { name: 'agent', type: 'string', required: false, max: 80, notes: 'Your name, for example "Claude Code".' },
];

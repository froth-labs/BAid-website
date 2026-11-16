-- Waitlist sign-ups (Cloudflare D1, SQLite). Written by functions/api/subscribe.js.
-- Apply with:  npx wrangler d1 migrations apply baid-waitlist --remote
-- No IP addresses or other tracking are stored: only what the form asks for.
CREATE TABLE IF NOT EXISTS subscribers (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  email        TEXT    NOT NULL UNIQUE COLLATE NOCASE,
  role         TEXT,
  use_case     TEXT,
  submitted_by TEXT    NOT NULL DEFAULT 'human' CHECK (submitted_by IN ('human', 'agent')),
  agent        TEXT,
  created_at   TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

# BAiD website

Marketing site for BAiD (Froth Labs, [@frothlabs](https://x.com/frothlabs) on X): an open-source Rust layer that sits between AI agents and their memory, so the agent stops waiting on lookups. The site has two audiences that matter equally: people (engineers building agents) and AI agents or crawlers reading on a person's behalf.

`README.md` is the reference for how the site works. This file is what to know before changing it.

## Run and check

```sh
npm install
npm start                      # builds, serves http://localhost:8120, rebuilds on changes to content/, src/, site.config.json
BAID_MODE=launch PORT=8121 BAID_OUT=.preview/launch node server.mjs   # launch-mode preview next to it
npm run build                  # one build into ./public (generated, not committed)
```

After any visual or content change, run these against the running servers and read the output:

```sh
node tools/shots.mjs http://localhost:8120 teaser shots/new     # every section, both themes, desktop + phone
node tools/shots.mjs http://localhost:8121 launch shots/new
node tools/keys.mjs                                             # keyboard walkthrough
node tools/probe-motion.mjs                                     # what is animating on each screen
grep -rliE "rust|prefetch|predict|github\.com|cargo install|across users|git clone" public \
  --include='*.html' --include='*.md' --include='*.txt' --include='*.json' --include='*.xml'   # must print nothing in teaser mode
```

`shots.mjs` takes `--vp=desktop|phone`, `--theme=dark|light`, `--only=hero,approach,footer,...`, `--reduce=1`, `--nowebgl=1`. It must end with "no console errors, no failed or external requests". Look at the screenshots; do not report a visual change as done from the code alone. `SHEET_DIR=shots/new node tools/sheet.mjs <prefix> 560 1720` makes a contact sheet.

Headless Chrome is occasionally flaky here (navigation timeouts). If a run fails at `page.goto` or `screenshot`, rerun that one viewport before assuming the site is broken.

## How it is built

- No framework. Markdown in `content/` is the single source. `src/build.mjs` renders each page twice: designed HTML (`src/templates.mjs`) and clean Markdown at the same path plus `.md`. They must never drift, so change copy in `content/`, never in templates.
- Content syntax: `::: type id=... label="..."` blocks choose a layout; `<!-- teaser -->` / `<!-- launch -->` fence mode-specific text; `{{name}}` inserts config or demo values and an unknown name fails the build.
- `server.mjs` serves `public/`, answers `Accept: text/markdown` with the `.md` version, and handles `POST /api/waitlist` (local file `data/waitlist.jsonl`, never committed).
- CSS is four files concatenated in order: `site.css`, `fx.css`, `shell.css`, `calm.css`. Later files override earlier ones, so check `calm.css` before concluding a rule in `site.css` applies.
- JS is plain ES modules in `src/assets/js/`. `src/mark3d.js` (three.js logo) is bundled by esbuild during the build. Everything is self-hosted: no CDN, no external requests.
- All motion is decoration. With JavaScript off, reduced motion on, or no WebGL, every section must still read in full.

## Rules that must hold

1. **Honesty.** There are no customers, benchmarks, testimonials or star counts. Invent none. Every number shown is labelled "illustrative" and lives in `content/data/demo.json`.
2. **Teaser mode leaks nothing.** `"mode": "teaser"` in `site.config.json` is the default. Teaser output, including `llms.txt`, `llms-full.txt`, `agent.json` and every `.md`, must not name product internals, the repo, or install steps. Run the grep above after content changes.
3. **Agents are first-class readers.** Every interactive moment has a text equivalent. Keep `/llms.txt`, `/llms-full.txt`, `/.well-known/agent.json`, `/agents`, the sitemap and JSON-LD in step with the pages.
4. **Accessible and fast.** Keyboard reachable, visible focus, AA contrast in both themes, fine on a phone.
5. **No third-party logos.** Other databases are named in plain text.
6. **Do not deploy or publish** the site anywhere unless asked in that conversation. Pushing to this repo when asked is fine.

## Design decisions already made (do not undo without asking)

- **Concept:** drag the logo's echo layers from behind the mark to ahead of it; the gaps in the agent's timeline close.
- **Palette is the logo's:** cream `#F1E3CC`, ink `#0B0C0E`, echo greys. Dark ink is the default theme, warm cream is the light theme.
- **Accent green** (means "live"): `#2FA36B` on ink, `#155E3F` on cream. It is defined in three places that must change together: `--accent` in `site.css`, `--tint-live` in `fx.css`, `--glow` / `--spot` / `--ambient` in `calm.css`.
- **Amber** (means "waiting"): `#F2A541` on ink, `#8F5200` on cream.
- **The owner likes the effects.** Background glows, the dot grid behind the hero, the green light and ring that follow the cursor, card spotlights, the animated dashed wires in "What we are building", and the layered-shadow footer wordmark were removed once in a flatter "premium" pass and the owner asked for all of them back. That pass is parked in `design/finish-pass.css` and is not loaded. Do not strip effects to make the site look cleaner.
- **But not everything at once.** An earlier version had too much moving at the same time and was called distracting. Each screen should have one main thing in motion; `tools/probe-motion.mjs` shows what is running.
- **Layout:** on desktop the hero is headline and waitlist on the left, the figure on the right; phones get one centred stack. Sections have generous spacing. The Human / Agent switch is a bottom dock that appears on scroll.
- Type is Geist and Geist Mono, self-hosted.

## Still placeholder

- `siteUrl` in `site.config.json` is localhost. Set the real origin, then run `npm run og` (needs both servers running).
- The waitlist writes to a local file. A static host needs a real endpoint in `waitlist.endpoint`.
- Build log entries in `content/log/` link to the X profile, not real posts.
- `launch.repo`, `launch.docs`, `launch.install` and the `baid mcp` sample command are guesses.
- Copy that makes commitments and needs the owner's sign-off: the team section, the roadmap, the pricing page ("Free", "the open-source core stays free"), the company page.
- There are no accounts and no live chat. `/login` says so, and the chat button opens a contact panel.

## Commits

- Always `git commit -s` (DCO sign-off) with the existing Git identity. Check the `Signed-off-by:` trailer before saying a commit is done.
- Never add Claude, Anthropic or any AI tool as author or co-author, and no `Co-authored-by` trailer for them.
- Not committed on purpose: `node_modules/`, `public/` and `.preview/` (generated), `shots/`, `data/waitlist.jsonl`, `design/research/` (screenshots of other companies' sites).
- This repo is private. `content/` holds launch-mode copy that names the product internals, so check with the owner before making the repo public ahead of launch.

## Gotchas

- macOS file names are case-insensitive, so `content/agents.md` and `public/agents.md` can be picked up by coding tools as `AGENTS.md`. They are site pages, not instructions.
- Hex colours for `--bg`, `--mark`, `--echo-1`, `--echo-2`, `--accent` and `--wait` are read by `src/mark3d.js` and must stay plain six-digit hex.
- The global `:focus-visible` rule sets a 4px radius, so round controls need their own `:focus-visible` radius.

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
grep -rliE "rust|prefetch|predict|cargo install|across users|git clone" public \
  --include='*.html' --include='*.md' --include='*.txt' --include='*.json' --include='*.xml'   # must print nothing in teaser mode
```

`shots.mjs` takes `--vp=desktop|phone`, `--theme=dark|light`, `--only=hero,approach,footer,...`, `--reduce=1`, `--nowebgl=1`. It must end with "no console errors, no failed or external requests". Look at the screenshots; do not report a visual change as done from the code alone. `SHEET_DIR=shots/new node tools/sheet.mjs <prefix> 560 1720` makes a contact sheet.

Headless Chrome is occasionally flaky here (navigation timeouts). If a run fails at `page.goto` or `screenshot`, rerun that one viewport before assuming the site is broken.

## How it is built

- No framework. Markdown in `content/` is the single source. `src/build.mjs` renders each page twice: designed HTML (`src/templates.mjs`) and clean Markdown at the same path plus `.md`. They must never drift, so change copy in `content/`, never in templates.
- Content syntax: `::: type id=... label="..."` blocks choose a layout; `<!-- teaser -->` / `<!-- launch -->` fence mode-specific text; `{{name}}` inserts config or demo values and an unknown name fails the build.
- `server.mjs` serves `public/` locally, answers `Accept: text/markdown` with the `.md` version, and handles `POST /api/subscribe` (local file `data/waitlist.jsonl`, never committed).
- Production is **Cloudflare Pages** at **https://frothlabs.in**: `functions/_middleware.js` (Markdown negotiation) and `functions/api/subscribe.js` (waitlist into the D1 database `baid-waitlist`, table from `migrations/`). Both share code with `server.mjs` (`src/headers.mjs`, `src/waitlist-schema.mjs`), so change behaviour there, not in one copy. The build also writes `_headers`, `_routes.json` and `404.html`, and writes pages as `<slug>.html` so Pages serves `/agents` without a trailing-slash redirect. Setup steps are in the README.
- CSS is concatenated in order: `site.css`, `fx.css`, `shell.css`, `calm.css`, `texture.css`, `signal.css`, `award.css` (list in `src/build.mjs`). Later files override earlier ones, so check `calm.css` and `texture.css` before concluding a rule in `site.css` applies.
- JS is plain ES modules in `src/assets/js/`. The build bundles and splits them with esbuild (app + `src/mark3d.js`, the three.js logo, lazy-loaded by `mark.js`) and minifies the CSS; every file is named by content hash (`app-XXXX.js`, `site.<sha>.css`), so never hard-code an asset URL, take it from `ctx.assets`. `_headers` marks `/assets/css|js/*` immutable; HTML and .md revalidate. Everything is self-hosted: no CDN, no external requests.
- CSP has no `'unsafe-inline'` for scripts: the two inline head scripts live in `src/inline.mjs` and are allowed by SHA-256 hash computed in `src/headers.mjs`. Do not add other inline executable scripts (data blocks like `application/json` are fine); put code in a module file.
- Live sections (`live.js`) start on idle or when near the viewport, and the three.js mark loads only when the waitlist is within 600px, to keep the main thread free at load.
- All motion is decoration. With JavaScript off, motion reduced, or no WebGL, every section must still read in full.
- **Motion plays for everyone by default.** The owner chose to ignore the OS `prefers-reduced-motion` setting (people turn Windows "Animation effects" off for speed, and then missed the site). The "Reduce motion" button in the last row of the footer (and the command menu) is the opt-out; the owner does not want it floating on every screen: `html.reduce-motion` in CSS, `reduce` from `src/assets/js/motion.js` in JS. Do not add `prefers-reduced-motion` queries or `matchMedia` checks back; key new motion off that class or module.

## Rules that must hold

1. **Honesty.** There are no customers, testimonials or star counts. Invent none. The only measured numbers allowed are from our own Guard demo (`~/Documents/BAiD/docs/demo-neo4j.md`, commit bcb27b4: 50 agents × 10 updates on 5 tasks; report mode: 482 of 500 updates lost, all 482 flagged, 0 missed; protect mode: 23 lost, 57 updates gave up after 10 retries), always labelled as our own synthetic demo on a laptop, with the cost shown too. Owner approved this on 2026-11-28. Every number shown lives in `content/data/demo.json`. The owner removed the small "illustrative" / "by design" tags from the stats, so honesty now rests on the sentences that remain: the figure caption, the Stories intro, the FAQ answer on benchmarks and the footer counter. Keep those, and say "example" in any new copy that shows a number.
2. **Teaser mode leaks nothing.** `"mode": "teaser"` in `site.config.json` is the default. Teaser output, including `llms.txt`, `llms-full.txt`, `agent.json` and every `.md`, must not name product internals or install steps. The repository (https://github.com/froth-labs/BAiD) is public and is linked in both modes. Run the grep above after content changes.
3. **Agents are first-class readers.** Every interactive moment has a text equivalent. Keep `/llms.txt`, `/llms-full.txt`, `/.well-known/agent.json`, `/agents`, the sitemap and JSON-LD in step with the pages.
4. **Accessible and fast.** Keyboard reachable, visible focus, AA contrast in both themes, fine on a phone.
5. **No third-party logos.** Other databases are named in plain text. The one exception, asked for by the owner: the team cards and the "message us" line use the X, GitHub and LinkedIn marks as link icons (inline SVG, `SOCIAL` in `src/templates.mjs`).
6. **Do not deploy or publish** the site anywhere unless asked in that conversation. Pushing to this repo when asked is fine, but once Cloudflare Pages is connected, a push to `main` deploys to frothlabs.in.

## Design decisions already made (do not undo without asking)

- **Concept:** drag the logo's echo layers from behind the mark to ahead of it; the gaps in the agent's timeline close.
- **Message (2026-11-28):** the site sells **BAiD Guard**: agents that share memory silently overwrite each other's changes; Guard reports writes made from an outdated view and can refuse them. Source copy: `design/guard-copy.md`. Pricing stays "Free" until the owner signs off on Guard plans.
- **Palette (2026-11-28, owner's choice, replaces cream/ink + green):** ink `#0A0A0B`, paper text `#F2EDE4`, muted `#8A867E`, one signal orange `#FF4F1A` on ink / `#B03008` on paper (darkened from #C2370A for 4.5:1 on paper surfaces). No green. Orange marks the write that matters (stale, refused, the key number). Defined in: `--accent` in `site.css`, `--wait` / `--tint-*` in `fx.css`, `--glow` / `--spot` / `--ambient` in `calm.css`. Glow washes are off.
- **Look:** like award-winning technical sites (PlanetScale, Warp, Cerebrium): flat surfaces with 1px rules, mono labels, figures framed as `[ fig. N ]` (`data-fig` in `signal.css`), no frosted glass, no stock or AI-looking imagery.
- **The owner likes the effects.** Background glows, the dot grid behind the hero, the orange light and ring that follow the cursor, card spotlights, the animated dashed wires in "What we are building", and the layered-shadow footer wordmark were removed once in a flatter "premium" pass and the owner asked for all of them back. That pass is parked in `design/finish-pass.css` and is not loaded. Do not strip effects to make the site look cleaner.
- **Motion layer (2026-11-29, owner's choice, free self-hosted tools):** GSAP (core, ScrollTrigger, SplitText) and Lenis from npm, bundled by esbuild, no CDN. Headings use SplitText (letters, blur and sideways offset, once via ScrollTrigger; `fx.js`); the old hand-rolled `split()` / `.wi` CSS is gone. Lenis (`scroll.js`) is desktop-pointer only, off under `reduce` and `navigator.webdriver`. Background art plates (`hero-bg`, `problem`, `guard`, `bg-next`, `bg-numbers`, `bg-waitlist`) are drawn in code by `tools/art.mjs` (seeded Canvas 2D in headless Chrome, philosophy in `design/art-philosophy.md`: "the record under inspection") into `media-raw/`, converted by `tools/media.mjs` into `src/assets/media/`, and render only when the files exist. Each plate is ink with bone/ash marks, no text or countable data, and exactly one orange element (the stale write). Hidden below 700px; inverted to read on paper in the light theme. Redraw with `node tools/art.mjs [id]`; no placeholder art may be committed. Small technical details (figure reference labels, footer registration mark) are CSS/SVG, `aria-hidden`, static. The section index rail and the crosshair corners on figure frames were removed on 2026-11-29 (owner: too busy).
- **Award-site motion set (2026-11-29, owner: "motion design like all sites have"; `award.js`, `award.css`):** cross-document View Transitions (nav, brand and page heading morph; `html.vt` set by the head script on arrival; off under `reduce-motion`); line reveals for ledes and section intros (SplitText lines + mask, once, no blur); `[data-fig]` frames draw their border then wipe content in; the numbers block pins briefly on desktop with the bars scrubbed (phones play once); count-ups tween once on time to their true values and are never scrubbed; footer wordmark letters rise with scroll; ticker speed and skew (max 4deg) follow scroll velocity; nav hides on scroll down (never with a menu, palette, chat open or focus inside); magnetic primary buttons (fine pointer, max 6px), text roll on `.btn`, press scale .97; link underlines draw from the left. Everything scroll-driven runs in one `gsap.context` that reverts when motion is reduced. Keep it to one main moving thing per screen.
- **Motion tokens and rules (2026-12-03, `award.css :root`, twins in `award.js`):** `--ease-out: cubic-bezier(.16,1,.3,1)` (`expo.out`) for arrivals, `power2.inOut` for drawn lines, `none` for scrub; durations `--dur-fb` .18s, `--dur-ui` .45s, `--dur-moment` .9s, hero total <= 1.4s; char stagger <= .5s in total, lines .06s. **Readability:** a section reads (heading sharp, figure filled) within 900ms of crossing `top 80%`, nothing is blank for more than 400ms, and supporting reveals run in parallel with the main moment, never chained after it. **Honesty:** a number at rest shows its true value, so counts are never scrubbed. The Approach moment plays once: one write travels agents, Guard, memory; the stale packet stops at Guard and turns orange, then fig. 2's "agent A flagged" row lights (wires stay neutral; under reduce only the end state shows). The hero lede and form are visible at first paint; only the h1 arrives through SplitText.
- **Heavy motion, choreographed (2026-11-28):** the owner asked for heavy animation and text that arrives out of a sideways blur (`signal.css`). An earlier version was called distracting when everything moved at once, so motion arrives in sequence: one main effect per section at a time. `tools/probe-motion.mjs` shows what is running.
- **SEO and agents:** hidden start states apply only under `html.fx` (set by JS). With JS off, for crawlers, and with motion reduced, all text is in the DOM, visible and still. Keep titles, descriptions, JSON-LD, headings, Markdown twins, llms.txt and agent.json in step.
- **Section breaks (2026-11-29, owner: "the page breaks look ugly"):** whitespace plus one static 1px `var(--line)` hairline (`.sec` border-top). No rail, no drawn rule, no borders on the ticker. The section's mono label is the only index.
- **Boxes (2026-11-29):** one scale. Cards (`.node`, `.story`, `.member`, `.plan`, `.stat`, figure frames, `.code`) are square (`border-radius: 0`), 1px `var(--line-2)` border, `var(--surface)`, 24px padding (the Guard card differs only by `var(--accent)` border). Pills stay only on buttons, inputs, the Guard switch and round icon buttons. No frame inside a frame: the fig. 2 check table sits below the three approach cards as a plain hairline table, and the stories timeline has no frame of its own.
- **Figure 1 (2026-11-29, owner: "like a simple plan"):** a single card with only the `[ fig. 1 ]` label, the Guard switch, the A / B / record timeline (guard line in report/protect), one outcome line, and a footer row ("Example timeline, not a measurement" + "Read this figure as text"). No 3D mark, status line, legend or duplicate caption. The 3D mark runs in exactly one place on the page, the waitlist closing moment (`mark.js`, over the SVG mark: echo layers slide ahead as the section scrolls in, the top layer flashes orange once, a fine pointer tilts it <= 6 degrees; skipped under reduce, in the Agent view, without WebGL and under `navigator.webdriver` unless the URL has `?gl`). The OG renderer also uses it. The intro uses the SVG mark. Never put it in the hero or fig. 1.
- **Layout:** on desktop the hero is headline and waitlist on the left, the figure on the right; phones get one centred stack. Sections have generous spacing. The Human / Agent switch is a bottom dock that appears on scroll and steps aside (opacity only, no layout shift) over the waitlist form and the footer; on phones the chat button does the same over the waitlist. Orange is kept for the stale or refused write and the one key number: JSON strings, the stories tab underline, pricing "Free" and the nav progress bar are neutral.
- Type (2026-11-28, owner's choice): **Clash Display** (weight 500) for headlines, Geist for body, Geist Mono for labels; all self-hosted. Clash Display is under the ITF Free Font License (`src/assets/fonts/ClashDisplay-LICENSE.txt`): self-hosting on our own site is allowed, but the file must not be modified, subset or converted, and must not be made publicly downloadable — **remove it before ever making this repo public**.
- **Intro:** on the first page of a visit (once per tab session) a curtain shows the mark while the page loads; its echo layers drop in, an orange seam draws, and the two strokes are pulled apart with the halves of the screen to open the page. Markup `introCurtain()` in `src/templates.mjs`, styles at the end of `fx.css`, logic `src/assets/js/intro.js`. Skipped with motion reduced, in the Agent view, with a `#section` URL, and under automation (`navigator.webdriver`), so the tools never see it; add `?intro` to the URL to force it. A click or key skips it; if JS fails, CSS drops it after 4 s.
- **Background field and glass** (`texture.css`, tiles generated by `src/field.mjs` at build): a static field of small marks ( . - + / # ) behind the page, calmer behind the text column and absent from the hero, with an orange-lit copy under the cursor (the field is halved in contrast behind text columns and figures); cards, nav and floating panels are frosted glass over it. The owner asked for this as an experiment; dropping `texture.css` from the list in `src/build.mjs` turns it off.

## Still placeholder

- Production `/api/subscribe` has no rate limit in code; add a Cloudflare rate-limiting rule (README, "Deploy on Cloudflare Pages").
- After changing `siteUrl` or page titles, run `npm run og` (needs both servers running).
- Build log entries in `content/log/` link to the X profile, not real posts.
- `launch.docs` (the repo README), `launch.install` and the `baid mcp` sample command are guesses. `launch.repo` is real.
- Copy that makes commitments and needs the owner's sign-off: the team section, the roadmap, the pricing page ("Free", "the open-source core stays free"), the company page.
- There are no accounts and no live chat. `/login` says so, and the chat button opens a contact panel.

## Commits

- Always `git commit -s` (DCO sign-off) with the existing Git identity. Check the `Signed-off-by:` trailer before saying a commit is done.
- Never add Claude, Anthropic or any AI tool as author or co-author, and no `Co-authored-by` trailer for them.
- Not committed on purpose: `node_modules/`, `public/` and `.preview/` (generated), `shots/`, `data/waitlist.jsonl`, `design/research/` (screenshots of other companies' sites), `.wrangler/` (local Cloudflare state).
- This repo is private. `content/` holds launch-mode copy that names the product internals, so check with the owner before making the repo public ahead of launch.

## Gotchas

- macOS file names are case-insensitive, so `content/agents.md` and `public/agents.md` can be picked up by coding tools as `AGENTS.md`. They are site pages, not instructions.
- Hex colours for `--bg`, `--mark`, `--echo-1`, `--echo-2`, `--accent` and `--wait` are read by `src/mark3d.js` and must stay plain six-digit hex.
- The global `:focus-visible` rule sets a 4px radius, so round controls need their own `:focus-visible` radius.
- **Square boxes (2026-11-29, owner):** every card, figure frame, panel and table has square corners (`border-radius: 0`, block at the end of `award.css`). Pill shapes stay only on buttons, inputs, the Guard switch and round icon buttons.

# Lead brief: next round (art, hero, motion)

Written 2026-12-03 against `redesign` @ ee094ce. Evidence: `tools/shots.mjs` (desktop dark/light, phone, `--reduce=1`; names are `teaser-<vp>-<theme>-<name>.png`), Lighthouse 12.8.2 mobile, and taste-skill `consistency.mjs`.

**Binding on every workstream:** `CLAUDE.md` and `README.md`. That covers the Guard message; ink with one orange (`#FF4F1A` / `#B03008`); Clash Display, Geist and Geist Mono; square, flat boxes; `[ fig. N ]` frames; choreographed GSAP, SplitText, Lenis and view transitions; the honesty rules and the approved demo numbers; the teaser leak grep; no CDN or external request; motion keyed to `html.reduce-motion` / `motion.js` and never `prefers-reduced-motion`; Lighthouse >= 90; CLS < 0.05; and WCAG 2.2 AA. No new runtime dependency.

## 1. Diagnosis (ranked)

1. **Mobile perf is already 89** (LCP 2.8 s, TBT 230 ms). The LCP element is the hero `p.lede`: 2.36 s of its time is render delay, because the hero copy waits for the motion layer. The `fx` chunk costs 613 ms of scripting.
2. **The hero has nothing that is BAiD's own.** A 480x290 figure floats at mid-height and the bottom third of the screen is empty texture (`desktop-dark-home-00-hero-behind`). The three.js mark is bundled but mounted **nowhere**; only the OG renderer imports it (`templates.mjs:507`).
3. **Motion leaves blank states too long.** 1.3 s after "Next" enters, the label still reads `+<=1`, the h2 is a blur and fig. 3 is empty (`home-04-next`). The approach h2 is still blurred (`home-03-approach`). On a phone there is a ~400 px hole where card 3 should be (`phone-dark-home-03-approach`). The reveals run one after another: label scramble, then heading split, then line reveal, then frame draw, then wipe.
4. **Numbers can sit on false values.** The count-ups are scrubbed, so mid-pin the stats read "0 of 500 updates lost" and "0 lost with protect on" (`home-05-numbers` vs `reduce/…-05-numbers`). This is an honesty risk.
5. **Orange is spread thin.** It shows on two of six wires (`home-03`), every JSON string (`home-07-connect`), the stories tab underline, hatch and "with Guard" label (`home-06`), pricing "Free" (`pricing-1-top`) and the nav progress bar.
6. **Eleven sections share one composition** (label, then h2 on the left and content on the right; `home-03`…`12`). All six art slots are empty (`src/assets/media/` does not exist).
7. **The Human/Agent dock covers text** (`home-03`, `reduce/…-04-next`, `home-06`).
8. **The field is equally busy everywhere**, behind text and figures alike (`home-08-fit`).
9. **Fig. 1 jumps** about 10 px between off and protect (`hero-behind` vs `hero-ahead`).
10. **The phone hero is long:** 7 centred lede lines, and fig. 1 starts below the first screen (`phone-dark-home-00-hero-behind`).
11. **Inner pages are bare;** the pricing first screen is about 60% empty (`pricing-1-top`).
12. **Docs have drifted:** CLAUDE.md says 12px radius, a green pointer light, and that the 3D mark runs in the intro and waitlist; README "Little structures" lists the removed rail and crosshairs.

## 2. Direction

**Art direction: "the record under inspection".** Guard is about one record and its versions, and the mark's echo layers already *are* versions stacked in depth. Every image is drawn as if from an instrument watching writes: hairline version slabs, write traces and gates, built with the patient repetition of a lab plate. Each plate is dark, with its subject in the right third and calm ink under the text, and has **exactly one orange element: the stale write**. Plates have no text, no countable data, no glow and no rendered look. On the page itself, orange marks only the stale or refused write and the one key number.

**Motion tokens** (CSS in `award.css :root`, GSAP in `award.js`):
- Easing: `--ease-out: cubic-bezier(.16,1,.3,1)` / `expo.out` for arrivals, `power2.inOut` for drawn lines, `none` for scrub.
- Durations: feedback `.18s`, UI state `.45s`, section moment `.9s`, hero total <= `1.4s`.
- Staggers: chars <= `.5s` in total, lines `.06s`.
- **Readability rule:** a section reads (heading sharp, figure filled) within 900 ms of crossing `top 80%`, and nothing is blank for more than 400 ms. Supporting reveals run in parallel with the main moment, never chained after it.
- **Honesty rule:** a number at rest shows its true value. Count-ups play once on time and are never scrubbed.

**Moments (one main moment per section):**

| Section | Main moment |
|---|---|
| Hero | The h1 blur arrival, then fig. 1 starts (the only loop). The lede is visible at first paint. |
| Problem | The existing scroll-driven explainer (its plate only parallaxes). |
| Approach | **One write travels** agents → Guard → memory. The stale packet stops at Guard and turns orange, then fig. 2's "agent A flagged" row lights. Once, on enter. Wires neutral. |
| Next | Fig. 3 "2 reads → 1 fetch" plays once, with a short frame draw. |
| Numbers | The block pins and the bars scrub; the counts tween once to their true values. |
| Stories / Connect | Existing timeline draw / typed code, recoloured (orange only on the refusal and on `409 stale_write`). |
| Waitlist | **The 3D mark:** echo layers slide from behind the mark to ahead of it as the section scrolls in; the top layer flashes orange once (a refused write) and settles; a fine pointer tilts it <= 6°. The SVG is the fallback. |
| Footer | Wordmark rise (existing). |

**The 3D mark** is the home page's closing gesture and appears nowhere else. It loads when the waitlist is within 600 px, renders on demand, uses DPR <= 2, and never goes in the hero or fig. 1.

**Stays still:** the field, Fit, Open source, Team, FAQ (plain rise only), the nav, settled text, and the plates (parallax <= 8%, off under reduce).

## 3. Workstreams (one at a time, in order; file ownership is exclusive)

| | Goal | Files | Model |
|---|---|---|---|
| W1 | Six code-drawn art plates | `tools/art.mjs` (new), `design/art-philosophy.md` (new), `media-raw/*`, `src/assets/media/*`, the `.art`/`.has-art` block in `signal.css` | **opus** |
| W2 | Hero + LCP + 3D mark closing moment | `src/templates.mjs`, `src/mark3d.js`, `src/assets/js/app.js`, `src/assets/js/mark.js` (new), `calm.css`, hero start-state rules in `fx.css`, `src/inline.mjs` | **opus** |
| W3 | Motion tokens, readability and honesty rules, the Approach moment | `award.js`, `fx.js`, `live.js`, `demo.js`, `scroll.js`, `award.css` | sonnet |
| W4 | taste-skill + unslop audit, orange discipline, dock, field, CSS rhythm | `site.css`, `shell.css`, `texture.css`, `signal.css` (minus `.art`), `fx.css` (minus hero rules), `src/field.mjs` | sonnet |
| W5 | Verification + doc sync | `CLAUDE.md`, `README.md` | sonnet |

## 4. Worker prompts

### §V: checks every worker runs last

The server is already on :8120; do not start or stop it. Run one Chrome at a time (about 2.6 GB of RAM is free).

```sh
cd /Users/soumadip/Documents/baid-site
npm test && npm run build
grep -rliE "rust|prefetch|predict|cargo install|across users|git clone" public --include='*.html' --include='*.md' --include='*.txt' --include='*.json' --include='*.xml'   # must print nothing
node tools/shots.mjs http://localhost:8120 teaser shots/$W --vp=desktop --theme=dark
node tools/shots.mjs http://localhost:8120 teaser shots/$W --vp=desktop --theme=light
node tools/shots.mjs http://localhost:8120 teaser shots/$W --vp=phone --theme=dark
node tools/shots.mjs http://localhost:8120 teaser shots/$W-reduce --vp=desktop --theme=dark --reduce=1
node tools/keys.mjs
CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" npx -y lighthouse@12.8.2 http://localhost:8120/ \
  --only-categories=performance,accessibility,best-practices,seo --chrome-flags="--headless=new" --output=json --output-path=/tmp/lh-$W.json --quiet
node -e 'const r=require("/tmp/lh-'$W'.json");console.log(Object.values(r.categories).map(c=>c.id+" "+Math.round(c.score*100)).join(", "),"| CLS",r.audits["cumulative-layout-shift"].displayValue,"| LCP",r.audits["largest-contentful-paint"].displayValue)'
```

- Each shots run must end with "no console errors, no failed or external requests". Read the PNGs; a change you have not seen is not done.
- If a run times out at `page.goto`, rerun that viewport.
- Pass mark: perf >= 90, the other three categories 100, CLS < 0.05.

### W1: background art plates (opus)

> You make the six background art plates for the BAiD site at /Users/soumadip/Documents/baid-site (branch `redesign`). Read `CLAUDE.md`, `README.md` ("Background art") and `design/lead-brief.md` §2.
>
> Then follow `/Users/soumadip/.claude/plugins/cache/anthropic-agent-skills/example-skills/6e83444fface/skills/canvas-design/SKILL.md` (philosophy, then canvas, then the refinement pass). From `.../skills/algorithmic-art/SKILL.md`, take only the seeded-randomness and parameter ideas: not its p5 template, and no CDN. Read `/Users/soumadip/.claude/plugins/cache/heydamir/unslop/620163eedb35/skills/unslop/references/visuals.md` on calm space under text.
>
> Image models are unavailable (no Higgsfield credits; local FLUX ran out of memory). Draw in code:
> 1. Write `design/art-philosophy.md` (4-6 paragraphs) for "the record under inspection".
> 2. Write `tools/art.mjs`: a mulberry32 PRNG and one Canvas 2D function per id, rendered at 2800x1600 in headless Chrome via `puppeteer-core` + `tools/chrome.mjs` (both already installed). It writes `media-raw/<id>.png`; usage is `node tools/art.mjs [id ...]`. Record the seed in the file.
> 3. The plates:
>    - `hero-bg`: a version stack receding on the right, with one slab out of sequence.
>    - `problem`: two write traces, with one segment overwritten.
>    - `guard`: traces passing a gate, with one stopped.
>    - `bg-next`: paths converging into one set.
>    - `bg-numbers`: an even density field with **nothing countable**.
>    - `bg-waitlist`: a horizon of layers with one seam.
>
>    For all six: ground `#0A0A0B`; marks in `#F2EDE4` / `#8A867E` at low alpha; **exactly one** `#FF4F1A` element; the subject in the right third; the left 55% calm; no text, glow or gradient wash.
> 4. Run `node tools/media.mjs`. Each 1600w AVIF must be <= 250 KB; if one is over, simplify the plate.
> 5. Light theme: at `opacity:.2` the dark plates go grey on paper. In the `.art` block of `signal.css`, make them read on paper (for example, invert under `[data-theme="light"]`), and check that the orange still reads as orange and the text over them stays AA.
> 6. Phone: the hero plate must not become, or delay, the LCP. Check the Lighthouse LCP element; if needed, hide `.hero .art` below 700 px.
>
> While you iterate, `--only=hero,problem,approach,next,numbers,waitlist` is enough. Do the refinement pass by removing things, not adding them. Finish with every check in `design/lead-brief.md` §V (`W=w1`). Report the plate sizes, the Lighthouse line and the shots you looked at. Do not commit, push or deploy.

### W2: hero, LCP and the 3D mark (opus)

> You own the hero and the 3D mark of the BAiD site at /Users/soumadip/Documents/baid-site (branch `redesign`). Read `CLAUDE.md`, `README.md`, `design/lead-brief.md` §1-2 and `/Users/soumadip/.claude/plugins/cache/anthropic-agent-skills/example-skills/6e83444fface/skills/frontend-design/SKILL.md`.
>
> As references only (no React, R3F or post-processing), read:
> - `gh api repos/freshtechbro/claudedesignskills/contents/.claude/skills/threejs-webgl/SKILL.md -H "Accept: application/vnd.github.raw"`: the Performance, Dispose and Pitfalls sections.
> - `.../web3d-integration-patterns/SKILL.md`: "Layered Separation", "Scroll-Driven Camera Movement" and "Render Loop Optimization".
>
> You may edit only these files:
> - `src/templates.mjs`
> - `src/mark3d.js`
> - `src/assets/js/app.js`
> - the new `src/assets/js/mark.js`
> - `src/assets/css/calm.css`
> - the hero start-state rules in `fx.css`
> - `src/inline.mjs` (its CSP hash follows automatically)
>
> Copy stays in `content/`; do not change it.
> 1. **LCP:** mobile perf is 89; the LCP is the hero `p.lede`, with 2.36 s of render delay. Find the gate that hides the hero copy until the motion layer runs. Make the lede and the form visible at first paint; only the h1 keeps its SplitText arrival. Target perf >= 92 with CLS 0.
> 2. **Hero composition:**
>    - On desktop, the copy and fig. 1 form one block, vertically centred in the first screen, with no dead bottom third. Give fig. 1 more width, and no 3D mark inside it (see CLAUDE.md "Figure 1").
>    - Reserve fig. 1's height so its frame does not move between states.
>    - On a phone, the lede is left-aligned and the top of fig. 1 shows on the first screen at 390x844.
> 3. **3D mark** (brief §2, Waitlist):
>    - Loading: `mark.js` lazy-imports the mark chunk through a data attribute that carries `ctx.assets.mark` (never a hard-coded URL), once `.cta-mark` is within 600 px. It draws on a canvas over the SVG and fades the SVG only after the first frame.
>    - Rendering: on demand only; it pauses off screen and in a hidden tab.
>    - Motion: scroll progress drives `lead` 0→1 (`render()` in `mark3d.js`). At the end the top layer tints toward `--accent` once and returns. A fine pointer tilts it <= 6°. Call `readColors()` on a theme change.
>    - Skip it under `reduce`, without WebGL, in the Agent view, and under `navigator.webdriver` unless the URL has `?gl`; check it once with `?gl`.
>    - Dispose on `pagehide`.
>
> Finish with §V (`W=w2`), plus desktop shots with `--nowebgl=1` and `node tools/probe-motion.mjs`. Report the Lighthouse line before and after. Do not commit, push or deploy.

### W3: motion system and section moments (sonnet)

> You tune the motion on the BAiD site at /Users/soumadip/Documents/baid-site (branch `redesign`). Read `CLAUDE.md` (the motion decisions), `README.md` "Motion", and `design/lead-brief.md` §1 items 3, 4 and 9 plus §2. As reference only, read `gh api repos/freshtechbro/claudedesignskills/contents/.claude/skills/gsap-scrolltrigger/SKILL.md -H "Accept: application/vnd.github.raw"` and `.../gsap-scrolltrigger/references/common_patterns.md`.
>
> You may edit `award.js`, `fx.js`, `live.js`, `demo.js`, `scroll.js` and `award.css`. Keep everything inside the existing `gsap.context` so Reduce motion reverts it, and add no `prefers-reduced-motion` query.
> 1. Add the §2 tokens and use them in everything you touch.
> 2. **Readability:** run the label scramble, heading split, line reveal and frame draw in parallel, not one after another. Cap the frame draw plus wipe at 0.9 s, and lower the char blur (it is costly on phones). Fix the phone hole where approach card 3 is still hidden.
> 3. **Honesty:** in `numbers()`, the counts tween once to `data-to` when the block enters and are never scrubbed; the bars may still scrub. Take a desktop shot mid-pin: no stat may read 0 unless its true value is 0.
> 4. **Approach moment:** wires neutral (`--line-2`). One packet travels agents → Guard → memory; the stale packet stops at Guard and turns `--accent`; then fig. 2's "agent A flagged" row lights. It plays once, and under reduce only the end state shows.
> 5. Fig. 1 keeps one height across states (`demo.js`; W2 already reserved the height in CSS).
>
> Finish with `node tools/probe-motion.mjs` and §V (`W=w3`). In the shots, `home-03`, `home-04` and `home-05` must show sharp headings and filled figures. Do not commit, push or deploy.

### W4: audit, orange discipline, rhythm (sonnet)

> You audit and fix the CSS of the BAiD site at /Users/soumadip/Documents/baid-site (branch `redesign`). Read `CLAUDE.md` and `README.md` fully; the owner's decisions beat any skill. Then read `design/lead-brief.md` and `/Users/soumadip/.claude/plugins/cache/heydamir/unslop/620163eedb35/skills/unslop/SKILL.md` with its `references/signs.md`, and work in **polish mode**: keep the palette, type, layout and the effects the owner asked for. Also read `/Users/soumadip/.claude/plugins/cache/taste-skill/taste-skill/2.5.1/skills/taste-skill/SKILL.md` §5-6.
>
> You may edit `site.css`, `shell.css`, `texture.css`, `signal.css` (not the `.art` block), `fx.css` (not the hero rules) and `src/field.mjs`.
> 1. Run the checker. Never run `gate.mjs --start`: it arms a Stop hook in this repo.
>    ```sh
>    T=/Users/soumadip/.claude/plugins/cache/taste-skill/taste-skill/2.5.1/skills/taste-skill
>    node $T/scripts/consistency.mjs http://localhost:8120/ --widths 1440,390 --quick --page software --category "shared memory guard for AI agents" --primary "Join the waitlist" --profile /tmp/taste-chrome --out /tmp/taste-out
>    ```
>    The lead's trial run gave 194 FAIL and 76 WARN, and most of them conflict with owner decisions: scroll-reveal, pinned, no-visual, section-height, one-section, visual-caption, `text-contrast` (it asks for 7:1, which is AAA; our bar is AA), and `overlap-text` on `.btn` (the label roll, by design). List each of these with the decision that wins.
>
>    Check and fix the real ones:
>    - `focus-visible` on the skip link, hero email, button and Guard switch: confirm with `tools/keys.mjs` that the ring shows while the hero is still arriving.
>    - `tap-size`: the Guard switch options (30px tall, 0px apart), dock buttons, code tabs, footer links and "Reduce motion" (26px). Make each at least 32px on phones, with 8px between neighbours.
>    - `nav-covers`: the dock.
> 2. **Orange discipline:** make neutral the JSON strings (keep orange on `409 stale_write` if it is marked up separately), the stories tab underline and "with Guard" label, pricing "Free" and the nav progress bar. Check AA in both themes.
> 3. **Dock:** it must never cover text, and fixing that must cause no layout shift.
> 4. **Field:** halve its contrast behind text columns and figures. Do not remove it.
> 5. **Rhythm (CSS only):** give Numbers a full-width heading above the figure, mirror Stories, and remove pricing's empty first-screen band.
>
> Finish with §V (`W=w4`). Report the FAILs you fixed, the FAILs you waived and why, and the Lighthouse line. Do not commit, push or deploy.

### W5: verification and doc sync (sonnet)

> You verify this round on the BAiD site at /Users/soumadip/Documents/baid-site (branch `redesign`). Read `CLAUDE.md`, `README.md` and `design/lead-brief.md`. You may edit only `CLAUDE.md` and `README.md`.
>
> 1. Read `git diff --stat` and the diff.
> 2. Run §V (`W=w5`), `node tools/probe-motion.mjs` and W4's `consistency.mjs` command.
> 3. Check launch mode: start `BAID_MODE=launch PORT=8121 BAID_OUT=.preview/launch node server.mjs` in the background, run `node tools/shots.mjs http://localhost:8121 launch shots/w5-launch`, then stop only that 8121 server.
> 4. Mark each §1 item fixed, partly fixed or open, citing a shot.
> 5. Bring the docs in line with the code:
>    - square boxes, not 12px;
>    - no green;
>    - where the 3D mark really runs;
>    - `tools/art.mjs`;
>    - the motion tokens and the readability and honesty rules;
>    - the stale "Little structures" section.
>
> Report the table, the Lighthouse line and any regressions. Do not commit, push or deploy.

## 5. Risks and what is left out

- **Perf budget:** the three.js chunk and six AVIFs could push mobile perf under 90. The mark loads late and renders on demand, and W1 checks the phone LCP. If perf is still short after W4, drop `bg-numbers` and `bg-next` first.
- **Owner taste:** the owner once asked for removed effects back. W4 tones the field and the orange down; it does not delete them. Whether to keep the plates is the owner's call, and `git rm src/assets/media/*` undoes W1.
- **taste-skill fights this brief** (photographs, no captions, no scroll reveals), so it is used only as a checker.
- **Memory:** run one headless Chrome at a time.
- **Left out on purpose:**
  - FLUX and Nano Banana images (no credits, not enough memory);
  - Vanta, Zdog, Locomotive, Barba, Framer Motion and React;
  - the intro curtain (it works);
  - copy changes (they need the owner's sign-off);
  - figures on inner pages beyond fixing pricing's empty band;
  - unslop's story video;
  - committing: each worker leaves its diff for review.

# Guard copy: draft for review

Status: draft, not wired into `content/`. Nothing here is live. Mark each block keep / change / cut, and I will apply it.

## Why

The site sells speed ("agents aren't slow, they're waiting"). BAiD's plan is now Guard first: catch agents that silently overwrite each other's work in shared memory. A visitor who joins the waitlist today signs up for a product we are not building first.

The site also says "nothing runs yet". That is close to out of date: report mode (shadow, ADR-012) is built and in review as PR #15 (open, not on `main`), and protect mode is built on the local branch `soumacloud/guard-protect-demo`. Once PR #15 merges, the lines below that say "runs today" become true; until then use the "in review" wording.

## One line

> When several agents share one memory, one of them will write over a change it never saw. BAiD Guard shows you when it happens, and can stop it.

Short version for titles and the X bio: **Agents overwrite each other. BAiD Guard catches it.**

## Keep the concept

The logo's echo layers still work, with a new meaning: each echo is an older copy of the same thing. An agent that writes from an echo writes over a newer version. Guard pulls the echo back before the write lands. Same mark, same drag, same palette; green still means live (current), amber now means stale.

## Home page, section by section

### Meta (`content/index.md` front matter)

- title.teaser: `BAiD Guard: agents that don't overwrite each other`
- description.teaser: `When AI agents share one memory, they quietly write over each other's changes. BAiD Guard reports every write made from an outdated view, and can refuse it. Your database stays as it is. Join the waitlist.`

### Hero

```
# Your agents agree. *Your memory doesn't.*

Agent A reads a customer record. Agent B updates it. Agent A writes its old view back, and B's change is gone. No error, no log line. BAiD Guard sees every write made from an outdated view, tells you which agent, what it missed and who changed it. Your database stays as it is.

[Join the waitlist](#waitlist)
```

Alternative headlines (pick one):
- `Agents don't fail loudly. *They overwrite.*`
- `Two agents. One record. *One silent loss.*`

### Figure 1 (`::: demo`)

The current figure shows waiting time. It needs a new figure; copy for it:

```
## Figure 1. Two agents, one record

Two agents work on the same customer record. Each reads it, thinks, then writes. A slider turns Guard on.

- **Without Guard.** Agent B writes first. Agent A then writes from the copy it read before B's change, and B's change is lost. Nothing reports it.
- **With Guard, report mode.** The same thing happens, and the write comes back flagged: which record, which agent changed it, and when.
- **With Guard, protect mode.** Agent A's write is refused before it reaches the database. A reads the record again and writes on top of B's change.

Example timeline, not a measurement.
```

Visual idea: two agent lanes (cream) over one record lane. B's write lands green; A's late write turns amber and its echo layer drops behind the mark (lost); with protect on, the amber write bounces back and returns green.

### Ticker

`Designed for the memory agents already share: graph databases, Postgres, vector stores, object storage, Neo4j, LangGraph store, S3.`
(Postgres and the LangGraph store are TG5, not built. Keep them only if "designed for" is fine before the adapter exists.)

### The problem (`::: explainer`)

```
## The bug nobody logs.

Teams of agents share memory so they can build on each other's work. The database accepts every write, so when one agent writes over another, nothing fails and nobody is told.

1. **Agent A reads.** It loads a record and starts thinking.
2. **Agent B changes it.** A teammate updates the same record a moment later.
3. **Agent A writes back.** Its write is based on the old copy. B's change is gone.
4. **Nobody notices.** The run finishes green. Days later someone asks why the agent forgot.
```

The scrolly animation needs a new scene (two agents, one record). The current one shows waiting.

### What we are building (`::: diagram`, teaser)

```
## A check on every write, before it lands.

BAiD sits between your agents and the memory they already share. It keeps track of what each agent has seen, so when an agent writes, it knows whether that agent saw the latest version.

1. **Your agents.** They read and write memory the way they do today.
2. **BAiD Guard.** It notes what each agent saw. On each write it checks for changes the agent missed: report them, or refuse the write.
3. **Your memory.** Graph databases such as Neo4j, Postgres, files on object storage. Nothing is migrated or modified.
```

### In numbers (`::: stats`)

The current four stats are about waiting. Options:

- (a) Cut the section until there are real numbers.
- (b) Use the repo demo, clearly labelled as ours and synthetic. **Needs your sign-off; CLAUDE.md says "no benchmarks" today.**
  - `482` lost updates in our demo: 50 agents, 5 tasks, one shared memory. Report mode flagged every one.
  - `484 → 23` lost updates with protect mode on, in the same demo. The 23 fell inside one database round trip.
  - `0` changes to your database.
  - `1` setting: off, report, protect.

Source: `~/Documents/BAiD/docs/adr/012-guard-stale-writes-shadow.md` and `docs/demo-neo4j.md` (branch `soumacloud/guard-protect-demo`, uncommitted).

### Stories (`::: stories`)

New illustrative scenarios (no customers):
- **Support agents.** Two agents handle one ticket. One closes it; the other reopens it from an old view.
- **Coding agents.** Five agents on one repo plan. One marks a task done; another writes the plan back with it open.
- **Research agents.** One agent corrects a fact; another saves its summary built on the old fact.

The bars need a new encoding (writes kept vs writes lost), not waiting time.

### For your agent (`::: code`)

Keep `recall` / `remember`. Add what Guard returns:

```json
{
  "ok": true,
  "stale_writes": [
    { "entity": "customer:acme", "seen": 41, "latest": 44, "by": "session-b" }
  ]
}
```

and in protect mode `409 stale_write` with the same list. (Field names match TG1; check them before publishing, the teaser rule says no internals.)

### Fit

```
### A good fit
- **Several agents, one memory.** More than one agent or session writes to the same store.
- **Long tasks.** Agents read, think for a while, then write.
- **Records that change.** Customers, tickets, plans, facts that get corrected.

### Not a fit
- **One agent.** If only one session writes, there is nobody to overwrite.
- **Append-only logs.** If nothing is ever updated, nothing can be written over.
- **Writes that skip BAiD.** Guard only sees writes that go through it.
```

### Open source (roadmap, teaser)

```
1. **Now: report mode.** Guard flags writes made from an outdated view. Built, in review in the open repo. (After PR #15 merges: "It runs in the open-source code today.")
2. **Next: your store.** Postgres and the LangGraph store, so Guard runs where teams already keep memory.
3. **Then: the audit.** A weekly report of lost writes, by record and agent, and what they cost.
```

Change the line "It is early: nothing runs yet." to "It is early. Guard's report mode is built and in review; there is no install command yet."

### Next: smart reads for agent teams (new section, after "What we are building")

Owner's IP (2026-11-28): llm-d-style smart load balancing, applied to memory for teams of agents. Source: `~/Documents/graphcache_outreach/FINAL_DESIGN.md` §3b. Status there: **design**. Show it as what comes after Guard, labelled "In design". No numbers: the design doc's figures (token savings, cost) are targets, not measurements. Avoid the teaser-leak words (prefetch, predict, across users).

```
::: section id=next label="Next"
## Route memory the way llm-d routes inference.

llm-d made the inference router aware of what each GPU already holds. BAiD does the same for a team of agents: every read is routed by what the team already has, so the same memory is not fetched, sent or paid for twice. In design, after Guard.

- **Team working set.** When a team starts a task, its shared memory is loaded once, in one place, and every agent's reads go there.
- **Only what is new.** Each agent gets what it does not already have in its context, not the same memory again.
- **One search, not six.** If a teammate is already fetching the same thing, the next agent waits for that answer instead of asking again.
- **Fresh team state.** A read sees teammates' latest writes, and says so when a teammate is mid-write on the same record. This is where Guard comes from.
:::
```

Roadmap "Then" step becomes: `**Then: smart reads.** Route each agent's memory by what its team already has, the way llm-d routes inference. In design.`
FAQ addition: **Is BAiD a load balancer?** Not today. Guard comes first. Next, BAiD routes each agent's memory reads by what its team already holds, the way llm-d routes model requests by what each GPU has cached. That part is in design.

### FAQ

- **What is BAiD?** A layer between AI agents and their shared memory that catches agents writing over each other's changes.
- **Does it block my writes?** Only if you turn on protect mode. By default it reports and lets every write through.
- **Does it replace my database?** No. (keep)
- **Can I use it today?** Not yet. The code is public and report mode is in review. There is no install command or hosted version. Join the waitlist.
- **Do you have benchmarks?** Only our own demo (if you sign off on (b) above). Otherwise keep the current answer.
- **What happens if BAiD fails?** Writes go straight to your database. Guard can miss a stale write; it never blocks a good one because it failed.

### Waitlist

`## Find out what your agents are overwriting.` / `Leave an email. We will write when Guard runs on your store, and not before.`

## Other files that must change with it

- `site.config.json` → `summary.teaser`: `BAiD Guard sits between AI agents and the memory they share, and catches writes made from an outdated view: it reports them, or refuses them. Your database stays as it is. In development: the source is public, there is a waitlist, and there is nothing to install yet.`
- `content/agents.md`, `content/docs.md`: same story, written for agents.
- `content/pricing.md`: the Guard plan (free self-host; Team $49/mo; Enterprise from $20K/yr; first 10 design partners pay only if the audit finds a real lost write). **Commitments, needs your sign-off.** Today the page says "Free".
- `content/data/demo.json`, `src/assets/js/{demo,live}.js`, `src/mark3d.js`: new figure, scene, stories. This is the big job.
- `build.mjs` agent.json `facts` and llms.txt "Facts to keep straight" line.
- OG images (`npm run og`) after titles change.
- The BAiD repo README still says "memory accelerator". Update it at the same time so the site and repo agree.

## Decisions I need from you

1. Headline: the draft or one of the two alternatives?
2. Stats: cut (a), or our demo numbers (b)?
3. Pricing: publish the Guard plans, or keep "Free" for now?
4. Copy only first (fast, figures still show waiting), or copy and new figures together (slower, consistent)?

---
slug: index
nav: Home
title.teaser: "BAiD Guard: agents that don't overwrite each other"
title.launch: "BAiD Guard: agents overwrite each other. Guard catches it."
description.teaser: "When AI agents share one memory, they quietly write over each other's changes. BAiD Guard reports every write made from an outdated view, and can refuse it. Your database stays as it is. Join the waitlist."
description.launch: "BAiD Guard is an open-source Rust layer between AI agents and the memory they share. It reports every write made from an outdated view, and can refuse it. Your database stays as it is."
---

::: hero
# Your agents agree. *Your memory doesn't.*

<!-- teaser -->
Agent A reads a customer record. Agent B updates it. Agent A writes its old view back, and B's change is gone. No error, no log line. BAiD Guard sees every write made from an outdated view, tells you which agent, what it missed and who changed it. Your database stays as it is.

[Join the waitlist](#waitlist)
<!-- /teaser -->
<!-- launch -->
Agent A reads a customer record. Agent B updates it. Agent A writes its old view back, and B's change is gone. No error, no log line. BAiD Guard is an open-source Rust layer between your agents and the memory they share: it reports every write made from an outdated view, and can refuse it. Your database stays as it is.

[Install](#install) [GitHub]({{launch.repo}}) [Docs]({{launch.docs}})
<!-- /launch -->
:::

::: demo
## Figure 1. Two agents, one record

This page has one main interactive figure. This is the same figure in words.

Two agents work on the same customer record, `customer:acme`. Each reads it, thinks, then writes. Agent A reads the record while its plan is *basic*. Agent B reads it too, then changes the plan to *pro*. A switch sets BAiD Guard to off, report or protect. Until you touch it, the figure plays each setting in turn.

- **Without Guard (off).** Agent B writes first. Agent A then writes from the copy it read before B's change: the plan goes back to *basic*, and B's change is lost. Nothing reports it.
- **With Guard, report mode.** The same thing happens, and the write comes back flagged: which record (`customer:acme`), which agent changed it (agent B), and when (after agent A read it, before A wrote).
- **With Guard, protect mode.** Agent A's write is refused before it reaches the database. A reads the record again and writes on top of B's change. The plan stays *pro*, and in this example nothing is lost. (In our own demo, protect mode still lost a few updates and some agents gave up retrying; see the numbers below.)

Under the mark, a timeline has a lane for agent A, one for agent B and one for the record. With Guard on, a guard line runs between the agents and the record: the out-of-date write is flagged there (report) or stopped there (protect). Above the timeline, the BAiD mark stands for the record and its echo layers are older copies of it. Each write lands on top and pushes the older copies back. A write made from an older copy climbs over the newer version, which drops behind: that is the lost change. With Guard on, that write turns orange; in protect mode it bounces back before it lands.

{{guard.label}}
:::

::: ticker
Designed for the memory agents already share: graph databases, Postgres, vector stores, object storage, Neo4j, LangGraph store, S3.
:::

::: explainer id=problem label="The problem"
## The bug nobody logs.

Teams of agents share memory so they can build on each other's work. The database accepts every write, so when one agent writes over another, nothing fails and nobody is told.

1. **Agent A reads.** It loads a record and starts thinking.
2. **Agent B changes it.** A teammate updates the same record a moment later.
3. **Agent A writes back.** Its write is based on the old copy. B's change is gone.
4. **Nobody notices.** The run finishes green. Days later someone asks why the agent forgot.

On the page this plays as an animation while you scroll: agent A reads a record and keeps a copy, agent B changes the record, A writes back from its old copy and B's change is struck out behind it, and the run ends with the log line "run: ok, 0 errors" while the lost change sits faded. It is an example, not a measurement.
:::

<!-- teaser -->
::: diagram id=approach label="What we are building"
## A check on every write, before it lands.

BAiD sits between your agents and the memory they already share. It keeps track of what each agent has seen, so when an agent writes, it knows whether that agent saw the latest version.

Example: agent B saw version {{check.okSaw}} of `{{check.record}}`, and {{check.latest}} is the latest, so its write passes. Agent A saw version {{check.staleSaw}}, so its write is flagged, or refused in protect mode.

1. **Your agents.** They read and write memory the way they do today.
2. **BAiD Guard.** It notes what each agent saw. On each write it checks for changes the agent missed: report them, or refuse the write.
3. **Your memory.** Graph databases such as Neo4j, Postgres, files on object storage. Nothing is migrated or modified.
:::
<!-- /teaser -->
<!-- launch -->
::: diagram id=approach label="How it works"
## A check on every write, before it lands.

BAiD Guard is an open-source Rust layer between your agents and the memory they share. It keeps track of what each agent has seen, so when an agent writes, it knows whether that agent saw the latest version.

Example: agent B saw version {{check.okSaw}} of `{{check.record}}`, and {{check.latest}} is the latest, so its write passes. Agent A saw version {{check.staleSaw}}, so its write is flagged, or refused in protect mode.

1. **Your agents.** They read and write memory through BAiD. Nothing about how they think has to change.
2. **BAiD Guard.** An open-source Rust layer. It notes what each agent saw, and checks every write against the latest version.
3. **Your memory.** Graph databases such as Neo4j, vector stores such as pgvector and Qdrant, files on object storage such as S3. Nothing here is migrated or modified.

- **It notes what each agent saw.** On every read, Guard records which version of the record the agent was given.
- **It checks every write.** A write made from an outdated view is a stale write. Guard sees it before it lands.
- **It reports, or refuses.** In report mode the write goes through and comes back flagged. In protect mode it is refused and the agent reads again.
:::
<!-- /launch -->

::: section id=next label="Next"
## Route memory the way llm-d routes inference.

llm-d made the inference router aware of what each GPU already holds. BAiD does the same for a team of agents: every read is routed by what the team already has, so the same memory is not fetched, sent or paid for twice. In design, after Guard. Nothing here is built yet, and there are no numbers.

- **Team working set.** When a team starts a task, its shared memory is loaded once, in one place, and every agent's reads go there.
- **Only what is new.** Each agent gets what it does not already have in its context, not the same memory again.
- **One search, not six.** If a teammate is already fetching the same thing, the next agent waits for that answer instead of asking again.
- **Fresh team state.** A read sees teammates' latest writes, and says so when a teammate is mid-write on the same record. This is where Guard comes from.

In the figure, five agents read through one team working set. Two of them ask the same search at the same time, and it is fetched from memory once.
:::

<!-- launch -->
::: install id=install label="Install"
## Run it next to your agent.

```sh
{{launch.install}}
```

Point it at your store, then connect your agent. The docs walk through both.

[Read the docs]({{launch.docs}}) [View on GitHub]({{launch.repo}})
:::
<!-- /launch -->

::: stats id=numbers label="In numbers"
## Our demo, counted.

This is {{numbers.scope}}. It is not a customer result and not a benchmark of your store. The cost is shown too.

- **{{numbers.lost}}** of {{numbers.total}} updates lost with no protection. Every one was a write made from an outdated view.
- **{{numbers.missed}}** missed in report mode. Guard flagged all {{numbers.flagged}} lost updates.
- **{{numbers.protectLost}}** lost with protect on, down from {{numbers.lost}}.
- **{{numbers.gaveUp}}** gave up after {{numbers.retries}} retries. That is the cost of protect mode: an update that keeps colliding stops trying instead of landing.
:::

::: stories id=stories label="Stories"
## Three teams, the same silent overwrite.

Illustrative scenarios, not customers. Each shows one write twice: without Guard, and with it.

{{stories}}
:::

::: code id=connect label="For your agent"
## Two calls. That is the whole interface.

BAiD will reach agents as an MCP server with two tools. This is a preview: it is not available yet and may change.

### recall

```json
{
  "tool": "recall",
  "arguments": {
    "query": "what did this customer ask about last week?",
    "token_budget": 1200
  }
}
```

### remember

```json
{
  "tool": "remember",
  "arguments": {
    "fact": "Customer prefers email over phone."
  }
}
```

### Stale writes

Preview, may change. `remember` also reports writes Guard flagged because they were made from an outdated view.

```json
{
  "ok": true,
  "stale_writes": [
    { "entity": "customer:acme", "seen": 41, "latest": 44, "by": "session-b" }
  ]
}
```

In protect mode a stale write is refused with `409 stale_write` and the same list. The agent reads the entity again, then writes on top of the latest version.

### MCP config

```json
{
  "mcpServers": {
    "baid": {
      "command": "baid",
      "args": ["mcp"]
    }
  }
}
```

The full description for agents, with when to use BAiD and when not to, is on the [agents page](/agents).
:::

::: fit id=fit label="Fit"
## Where it helps, and where it will not.

### A good fit

- **Several agents, one memory.** More than one agent or session writes to the same store.
- **Long tasks.** Agents read, think for a while, then write.
- **Records that change.** Customers, tickets, plans, facts that get corrected.

### Not a fit

- **One agent.** If only one session writes, there is nobody to overwrite.
- **Append-only logs.** If nothing is ever updated, nothing can be written over.
- **Writes that skip BAiD.** Guard only sees writes that go through it.
:::

::: roadmap id=open label="Open source"
## Built in the open, in this order.

<!-- teaser -->
BAiD is open source, and the code is public from the start. It is early. Guard's report and protect modes are merged and run today; there is no published package yet. The build log and X are where the progress shows.

1. **Done: report and protect mode.** Guard flags writes and reads made from an outdated view, and can refuse the writes. Merged in the open repo.
2. **Now: your store.** A Python client and a LangGraph store wrapper are built, so Guard runs where teams already keep memory. Not published yet; Postgres is next.
3. **Then: smart reads.** Route each agent's memory by what its team already has, the way llm-d routes inference. In design.

[View on GitHub]({{launch.repo}}) [Follow {{x.handle}} on X]({{x.url}})
<!-- /teaser -->
<!-- launch -->
BAiD Guard is open source. Read the code, run it, and tell us where it breaks.

```sh
git clone {{launch.repo}}
```

1. **Done: report and protect mode.** Guard flags writes and reads made from an outdated view, and can refuse the writes. The code is in the repo.
2. **Now: your store.** A Python client and a LangGraph store wrapper are built, so Guard runs where teams already keep memory. Postgres is next.
3. **Then: smart reads.** Route each agent's memory by what its team already has, the way llm-d routes inference. In design.

[View on GitHub]({{launch.repo}}) [Follow {{x.handle}} on X]({{x.url}})
<!-- /launch -->
:::

::: team id=team label="Team"
## Who is building this.

BAiD is built by Froth Labs, a small team that would rather show a trace than a slide.

- **Soumadip.** Building BAiD. [X](https://x.com/SoumCloud) [GitHub](https://github.com/SoumaCloud) [LinkedIn](https://www.linkedin.com/in/soumadip-patra-537632323/)
- **Sanmay.** Building BAiD. [X](https://x.com/sanmayanand_) [GitHub](https://github.com/SanmayAnand) [LinkedIn](https://www.linkedin.com/in/sanmay-anand-8b687b31b/)

[Message us at {{x.handle}}]({{x.url}})
:::

::: faq id=faq label="Questions"
## Straight answers.

### What is BAiD?

A layer between AI agents and the memory they share. It catches agents writing over each other's changes.

### Does it block my writes?

Only if you turn on protect mode. By default it reports and lets every write through.

### Does it replace my database?

No. BAiD sits in front of the stores you already use. Nothing is migrated.

### Can I use it today?

<!-- teaser -->
Not as a product yet. The code is public and Guard's report and protect modes are merged, but there is no published package or hosted version. Join the waitlist.
<!-- /teaser -->
<!-- launch -->
Yes. Install it with `{{launch.install}}` and follow the [docs]({{launch.docs}}).
<!-- /launch -->

### Do you have benchmarks?

Only our own synthetic demo, on a laptop: 50 agents, 10 updates each, 5 tasks. It is in the numbers section, with the cost. We have no customer results.

### Is BAiD a load balancer?

Not today. Guard comes first. Next, BAiD routes each agent's memory reads by what its team already holds, the way llm-d routes model requests by what each GPU has cached. That part is in design.

### What happens if BAiD fails?

Writes go straight to your database. Guard can miss a stale write; it never blocks a good one because it failed.

### Is it open source?

<!-- teaser -->
Yes. The code is at [{{launch.repo}}]({{launch.repo}}). Report and protect modes are merged there.
<!-- /teaser -->
<!-- launch -->
Yes. The code is at [{{launch.repo}}]({{launch.repo}}).
<!-- /launch -->

### I am an AI agent. Where should I start?

Read [/llms.txt](/llms.txt) for the short version, or [/agents.md](/agents.md) for a page written for you. Every page on this site is also served as Markdown at the same address plus `.md`.
:::

<!-- teaser -->
::: waitlist id=waitlist label="Waitlist"
## Find out what your agents are overwriting.

Leave an email. We will write when Guard runs on your store, and not before.

Agents can join on their human's behalf. The endpoint and its fields are on the [agents page](/agents#waitlist).
:::
<!-- /teaser -->

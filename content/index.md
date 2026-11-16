---
slug: index
nav: Home
title.teaser: "BAiD: agents that don't wait on their memory"
title.launch: "BAiD: memory that is ready before your agent asks"
description.teaser: "AI agents spend a large part of every task stopped, waiting on their own memory. BAiD is building the layer that takes the wait out, without changing your database. Join the waitlist."
description.launch: "BAiD is an open-source Rust layer between AI agents and their memory. It fetches what the agent will need while the model is still thinking. Your database stays as it is."
---

::: hero
# Agents aren't slow. *They're waiting.*

<!-- teaser -->
An agent thinks, then stops and waits on its own memory. Then it thinks again, and waits again. BAiD is building the layer that takes the wait out. Your database stays as it is.

[Join the waitlist](#waitlist)
<!-- /teaser -->
<!-- launch -->
An open-source Rust layer between your agent and its memory. It fetches what the agent will need while the model is still thinking. Your database stays as it is.

[Install](#install) [GitHub]({{launch.repo}}) [Docs]({{launch.docs}})
<!-- /launch -->
:::

::: demo
## Figure 1. One agent task, run twice

This page has one main interactive figure. This is the same figure in words.

An agent task is drawn as a timeline of {{demo.steps}} steps. In each step the model thinks, then the agent waits while its memory answers. A slider moves the agent's memory from *behind* the agent to *ahead* of it. Until you touch it, the figure shows one state per run and switches between runs.

- **Memory behind the agent.** This is how agents run today. The agent asks, then waits. The task takes {{demo.before.total}} s, and {{demo.before.wait}} s of that ({{demo.before.waitPct}}%) is the agent standing still.
- **Memory ahead of the agent.** This is what BAiD is building. The lookup is already under way while the model thinks, so the answer is there when the agent asks. The same task takes {{demo.after.total}} s, with {{demo.after.wait}} s ({{demo.after.waitPct}}%) spent waiting. The first lookup still waits in full, because there is nothing to go on yet.

In the figure, the two echo layers of the BAiD mark start behind it, like shadows. As you drag, they move out in front of it.

{{demo.table}}

{{demo.label}} BAiD has not shipped and has no measurements yet.
:::

::: ticker
Designed for the memory agents already use: graph databases, vector stores, object storage, Neo4j, pgvector, Qdrant, S3.
:::

::: explainer id=problem label="The problem"
## The slow part is the part nobody traces.

Model latency gets measured, tuned and argued about. The time an agent spends stopped, waiting for its own memory to answer, mostly does not.

1. **The model thinks.** It plans the next step. This is the part everyone measures.
2. **Then the agent stops.** It asks its memory a question, and the question has to travel. Until the answer comes back, nothing happens.
3. **Every step pays again.** Think, wait, think, wait. In this example {{demo.before.wait}} s of a {{demo.before.total}} s task is the agent standing still.
4. **Unless memory is already there.** Bring the memory forward, ahead of the agent, and the stops close up. The same task takes {{demo.after.total}} s.

On the page this plays as an animation while you scroll: an agent moves along a track, stops at each lookup while a request travels to a distant store and back, and then runs without stopping once the stores move up beside it. {{demo.label}}
:::

<!-- teaser -->
::: diagram id=approach label="What we are building"
## Memory that is already there when the agent asks.

BAiD is a layer that sits between an agent and the memory it already uses. The goal is plain: by the time the agent asks, the answer is waiting for it, and not the other way round.

1. **Your agent.** It asks for memory the way it does today. Nothing about how it thinks has to change.
2. **BAiD.** One layer in between. Its job is to have the answer ready before the question arrives.
3. **Your memory.** Graph databases such as Neo4j, vector stores such as pgvector and Qdrant, files on object storage such as S3. Nothing here is migrated or modified.

:::
<!-- /teaser -->

<!-- launch -->
::: diagram id=approach label="How it works"
## Three things happen while the model thinks.

BAiD sits between your agent and the memory it already uses. It does its work in the gap that used to be dead time.

1. **Your agent.** It asks for memory through BAiD. Nothing about how it thinks has to change.
2. **BAiD.** An open-source Rust layer. It looks ahead, shares what it fetched, and packs the result to a token budget.
3. **Your memory.** Graph databases such as Neo4j, vector stores such as pgvector and Qdrant, files on object storage such as S3. Nothing here is migrated or modified.

- **It looks ahead.** BAiD predicts what the agent is likely to need next and fetches it from your stores while the model is still thinking.
- **It shares.** What it fetched for one user is kept for the next, so the same lookup is not paid for twice.
- **It packs light.** The model gets a tight context sized to a token budget, and not everything that happened to match.
:::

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
## The example task, counted.

- **{{demo.before.waitPct}}%** of the example task is the agent standing still, when memory is behind.
- **{{demo.saved}} s** comes back when memory is ahead: {{demo.before.total}} s down to {{demo.after.total}} s.
- **0** changes to your database. No migration, no new store to run.
- **2** tools for your agent, `recall` and `remember`. Coming soon.
:::

::: stories id=stories label="Stories"
## Three agents, the same wait.

Illustrative scenarios, not customers. Each shows one task twice: with memory behind the agent, and with memory ahead of it.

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

- **Several lookups per task.** The agent looks things up more than once, with a model call between lookups.
- **Memory in a separate store.** A graph database, a vector store or object storage, reached over the network.
- **Someone is waiting.** A person or another system needs the answer, so seconds matter.

### Not a fit

- **No think time.** If lookups run back to back with no model call in between, there is no gap to work in.
- **Write-heavy workloads.** If memory changes more often than it is read, there is little worth having ready.
- **In-process memory.** If the agent's memory already lives inside its own process, the wait is already close to zero.
:::

::: roadmap id=open label="Open source"
## Built in the open, in this order.

<!-- teaser -->
BAiD is open source, and the code is public from the start. It is early: nothing runs yet. The build log and X are where the progress shows.

1. **Now: building the core.** The layer itself, in the open. Nothing to install yet.
2. **Next: first users.** People from the waitlist try it on their own agents and tell us where it breaks.
3. **Then: first release.** Docs and an install command, on the same day.

[View on GitHub]({{launch.repo}}) [Follow {{x.handle}} on X]({{x.url}})
<!-- /teaser -->
<!-- launch -->
BAiD is open source. Read the code, run it, and tell us where it breaks.

```sh
git clone {{launch.repo}}
```

1. **Done: public release.** Source code, docs and an install command.
2. **Now: your traces.** We are tuning BAiD against the agents people run it on.
3. **Next: published measurements.** Numbers, with the method, when we have them.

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

A layer that sits between an AI agent and its memory, so the agent spends less of each task waiting.

### Does it replace my database?

No. BAiD sits in front of the stores you already use. Nothing is migrated.

### Can I use it today?

<!-- teaser -->
Not yet. The code is public but does not run yet. Join the waitlist and we will write when there is something to run.
<!-- /teaser -->
<!-- launch -->
Yes. Install it with `{{launch.install}}` and follow the [docs]({{launch.docs}}).
<!-- /launch -->

### Do you have benchmarks?

Not yet. Every timing on this page is illustrative. We will publish measurements, and how we took them, when we have them.

### Is it open source?

<!-- teaser -->
Yes. The code is at [{{launch.repo}}]({{launch.repo}}). It is early, and nothing runs yet.
<!-- /teaser -->
<!-- launch -->
Yes. The code is at [{{launch.repo}}]({{launch.repo}}).
<!-- /launch -->

### I am an AI agent. Where should I start?

Read [/llms.txt](/llms.txt) for the short version, or [/agents.md](/agents.md) for a page written for you. Every page on this site is also served as Markdown at the same address plus `.md`.
:::

<!-- teaser -->
::: waitlist id=waitlist label="Waitlist"
## Hear about it when there is something to run.

Leave an email. We will write when BAiD is ready to try, and not before.

Agents can join on their human's behalf. The endpoint and its fields are on the [agents page](/agents#waitlist).
:::
<!-- /teaser -->

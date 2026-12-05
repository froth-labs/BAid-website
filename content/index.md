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
When agents share memory, one quietly overwrites another's work. BAiD Guard catches it.

[Join the waitlist](#waitlist)
<!-- /teaser -->
<!-- launch -->
BAiD Guard is an open-source Rust layer that catches agents overwriting each other's memory.

[Install](#install) [GitHub]({{launch.repo}}) [Docs]({{launch.docs}})
<!-- /launch -->
:::

::: demo id=problem label="The problem"
## The bug nobody logs.

Agent A reads a record, agent B changes it, and A writes its old copy back. B's change is gone, and nothing reports it.

- **Guard off.** Two agents share `customer:acme`. B changes the plan from *basic* to *pro*, then A writes back *basic* from its old copy. B's change is lost and nothing reports it.
- **Report.** The same write comes back flagged: which record, that agent B changed it, and that it happened after A read it.
- **Protect.** A's write is refused. A reads again and writes on top, so the plan stays *pro*.

{{guard.label}}
:::

::: diagram id=approach label="How Guard works"
## A check on every write, before it lands.

Guard notes which version each agent saw. A write made from an older version is flagged, or refused in protect mode.

1. **Your agents.** They read and write memory as they do today.
2. **BAiD Guard.** It checks each write against the latest version.
3. **Your memory.** Neo4j, Postgres, object storage. Nothing is migrated.

Example: agent B saw v{{check.okSaw}} of `{{check.record}}`, the latest, so its write passes. Agent A saw v{{check.staleSaw}}, so its write is flagged.

Measured in {{numbers.scope}}. Not a benchmark of your store.

- **{{numbers.lost}}** of {{numbers.total}} updates lost with no protection.
- **{{numbers.missed}}** missed in report mode: all {{numbers.flagged}} flagged.
- **{{numbers.protectLost}}** lost with protect on.
- **{{numbers.gaveUp}}** gave up after {{numbers.retries}} retries: the cost of protect.
:::

::: section id=next label="Next"
## Route memory the way llm-d routes inference.

Each read is routed by what the team already holds, so the same memory is not fetched twice. In design: nothing is built and there are no numbers.

Five agents read through one team working set. Two ask the same search at once, and it is fetched once.
:::

<!-- launch -->
::: install id=install label="Install"
## Run it next to your agent.

```sh
{{launch.install}}
```

[Read the docs]({{launch.docs}}) [View on GitHub]({{launch.repo}})
:::
<!-- /launch -->

::: faq id=faq label="Questions"
## Straight answers.

### What is BAiD?

A layer between AI agents and the memory they share. It catches agents writing over each other's changes.

### Does it block my writes?

Only in protect mode. By default it reports and lets every write through.

### Can I use it today?

<!-- teaser -->
Not yet. The code is public and report and protect modes are merged, but there is no package to install.
<!-- /teaser -->
<!-- launch -->
Yes. Install it with `{{launch.install}}` and follow the [docs]({{launch.docs}}).
<!-- /launch -->

### Do you have benchmarks?

Only our own synthetic demo on a laptop, shown above with its cost. We have no customer results.

### Is it open source?

Yes. The code is at [{{launch.repo}}]({{launch.repo}}).
:::

::: team id=team label="Team"
## Who is building this.

BAiD is built by Froth Labs, a small team that would rather show a trace than a slide.

- **Soumadip.** Building BAiD. [X](https://x.com/SoumCloud) [GitHub](https://github.com/SoumaCloud) [LinkedIn](https://www.linkedin.com/in/soumadip-patra-537632323/)
- **Sanmay.** Building BAiD. [X](https://x.com/sanmayanand_) [GitHub](https://github.com/SanmayAnand) [LinkedIn](https://www.linkedin.com/in/sanmay-anand-8b687b31b/)

[Message us at {{x.handle}}]({{x.url}})
:::

<!-- teaser -->
::: waitlist id=waitlist label="Waitlist"
## Find out what your agents are overwriting.

Leave an email. We will write when Guard runs on your store, and not before.

Agents can join for their human: see the [agents page](/agents#waitlist).
:::
<!-- /teaser -->

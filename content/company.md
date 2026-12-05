---
slug: company
nav: Company
og: Company
title: "Froth Labs: the team behind BAiD Guard"
description: "Who is building BAiD Guard at Froth Labs, what we believe about AI agents that share memory, and how to reach us."
---

::: pagehead label="Company"
# We look at the part of the machine *nobody traces.*

BAiD is built by Froth Labs. We think the next failures of AI agents will not come from the model. They will come from the plumbing between the model and the memory it shares with other agents.

[Follow {{x.handle}} on X]({{x.url}}) [Read the build log](#log)
:::

::: section id=mission label="Mission"
## Agents should not erase each other's work.

When several agents share one memory, one will write over a change it never saw. Nothing fails and nobody is told. We are building BAiD Guard, which reports those writes and can refuse them, without asking anyone to change their database.
:::

::: section id=principles label="How we work"
## Four rules we hold ourselves to.

1. **Show the trace.** If we claim Guard caught something, we show what was lost and how we counted it.
2. **No invented numbers.** The only numbers we show are from our own synthetic demo, labelled as such, with the cost next to them.
3. **Leave the database alone.** Nobody should have to migrate to stop agents overwriting each other.
4. **Write for agents too.** Every page here is also plain Markdown, because agents read this site on behalf of people.
:::

::: roadmap id=roadmap label="Roadmap"
## Built in the open, in this order.

1. **Done: report and protect mode.** Guard flags writes made from an outdated view, and can refuse them. Merged in the open repo.
2. **Now: your store.** A Python client and a LangGraph store wrapper are built, and the server can reserve a checked write so two racing agents cannot both pass. Next: the client reserves by default, then the audit report. A Postgres adapter is planned.
3. **Then: smart reads.** Route each agent's memory by what its team already has, the way llm-d routes inference. In design.

[View on GitHub]({{launch.repo}})
:::

::: team id=team label="Team"
## Who is building this.

A small team that would rather show a trace than a slide.

- **Soumadip.** Building BAiD. [X](https://x.com/SoumCloud) [GitHub](https://github.com/SoumaCloud) [LinkedIn](https://www.linkedin.com/in/soumadip-patra-537632323/)
- **Sanmay.** Building BAiD. [X](https://x.com/sanmayanand_) [GitHub](https://github.com/SanmayAnand) [LinkedIn](https://www.linkedin.com/in/sanmay-anand-8b687b31b/)

[Message us at {{x.handle}}]({{x.url}})
:::

::: log id=log label="Build log"
## Notes from the build.

Short notes as we go. Longer threads are on X at [{{x.handle}}]({{x.url}}).

{{log}}
:::

::: section id=contact label="Contact"
## Reach a person.

The fastest way is X, at [{{x.handle}}]({{x.url}}). We read everything.

[Message us on X]({{x.url}}) [Join the waitlist](/#waitlist)
:::

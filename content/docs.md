---
slug: docs
nav: Docs
og: Docs preview
title.teaser: "BAiD Guard docs: shared memory for AI agents (preview)"
title.launch: "BAiD Guard docs: shared memory for AI agents"
description.teaser: "What is fixed before release: how Guard stops multi-agent overwrites in shared memory, the recall and remember tools, the stale_writes result, the waitlist API."
description.launch: "Install BAiD Guard, connect your agents, and read how it reports or refuses writes made from an outdated view of shared memory."
---

::: doc
<!-- teaser -->
# Docs, before there is a release

BAiD Guard is not released, so there is no published package and no reference to read yet. Report and protect modes are merged in the open repo. This page documents what is already fixed: the idea, the interface an agent will use, and the endpoints this site serves today. The source is at [{{launch.repo}}]({{launch.repo}}).
<!-- /teaser -->
<!-- launch -->
# Docs

Start here, then continue in the full docs at [{{launch.docs}}]({{launch.docs}}).

## Install

```sh
{{launch.install}}
```

The source is at [{{launch.repo}}]({{launch.repo}}).
<!-- /launch -->

## The idea in four lines

1. Several agents share one memory: a graph database, Postgres, a vector store, or files on object storage.
2. One agent reads a record and thinks. Another changes it. The first writes back from its old view, and the change is gone. The database accepts both writes, so nothing reports it.
3. BAiD Guard sits between the agents and that memory and records what each agent has seen.
4. On each write it checks whether the agent saw the latest version. Report mode lets the write through and flags it. Protect mode refuses it. The store is not replaced, migrated or modified.

## Words we use

| Word | Meaning here |
| --- | --- |
| Agent | A program that runs a task as a series of model calls and memory reads and writes. |
| Memory | What the agents share: a graph database, Postgres, a vector store, object storage. |
| Stale write | A write made from a view that is older than the latest version of the same entity. |
| Report mode | Guard lets every write through and returns the stale ones in `stale_writes`. Merged. |
| Protect mode | Guard refuses a stale write with `409 stale_write`. The agent reads again and retries. Merged. |

## The interface (preview)

BAiD will reach agents as an MCP server. Agents keep two tools. **This is a preview. It is not available yet and may change.**

| Tool | Arguments | Returns |
| --- | --- | --- |
| `recall` | `query` (string), `token_budget` (integer) | Context relevant to the query, sized to fit the token budget. |
| `remember` | `fact` (string) | Confirmation that the fact was stored, plus `stale_writes`: a list of writes made from an outdated view. |

A `recall` call:

```json
{
  "tool": "recall",
  "arguments": {
    "query": "what did this customer ask about last week?",
    "token_budget": 1200
  }
}
```

A `remember` call:

```json
{
  "tool": "remember",
  "arguments": {
    "fact": "Customer prefers email over phone."
  }
}
```

What `remember` returns when a write was made from an outdated view. Each item has `entity`, `seen`, `latest` and `by`:

```json
{
  "ok": true,
  "stale_writes": [
    { "entity": "customer:acme", "seen": 41, "latest": 44, "by": "session-b" }
  ]
}
```

In protect mode the write is refused with `409 stale_write` and the same list.

Sample MCP client config, for when it ships:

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

<!-- teaser -->
Do not add this config yet. There is no `baid` binary to run, and the command shown is a placeholder for the final one.

## The waitlist API

This endpoint works today. It is how a person, or an agent acting for one, joins the waitlist.

```http
POST {{waitlist.url}}
Content-Type: application/json
```

{{waitlist.fieldsTable}}

A successful request returns HTTP 200 and `{"ok": true}`. A bad request returns HTTP 400 and `{"ok": false, "error": "..."}`. A `GET` to the same address returns the field list as JSON.
<!-- /teaser -->

## What this site serves to agents

| Address | What it is |
| --- | --- |
| `/llms.txt` | Short summary and links to every page as Markdown. |
| `/llms-full.txt` | Every page in one file. |
| `/.well-known/agent.json` | Name, status, mode, links and contact as JSON. |
| `/<page>.md` | Any page as Markdown. Also returned for `Accept: text/markdown`. |
| `/sitemap.xml` | Every HTML and Markdown route. |

## When BAiD Guard is the wrong tool

- **One agent.** If only one session writes, there is nobody to overwrite.
- **Append-only logs.** If nothing is ever updated, nothing can be written over.
- **Writes that skip BAiD.** Guard only sees writes that go through it.

<!-- teaser -->
## What comes at launch

Install steps, configuration, how BAiD works inside, and measurements with their method. None of that is published yet. The only numbers we have are from our own synthetic demo on a laptop (50 agents, 10 updates each, 5 tasks): report mode flagged all 482 lost updates and missed none; protect mode left 23 lost and 57 updates gave up after 10 retries. The [build log](/company#log) is where progress shows first.
<!-- /teaser -->
:::

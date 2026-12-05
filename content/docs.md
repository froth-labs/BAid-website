---
slug: docs
nav: Docs
og: Docs preview
title.teaser: "BAiD Guard docs: shared memory for AI agents (preview)"
title.launch: "BAiD Guard docs: shared memory for AI agents"
description.teaser: "BAiD Guard docs (preview): how Guard reports or refuses writes made from an outdated view of shared memory, what it returns, its limits, and the waitlist API."
description.launch: "Install BAiD Guard, connect your agents, and read how it reports or refuses writes made from an outdated view of shared memory."
---

::: doc
<!-- teaser -->
# Guard docs (preview)

Guard is not released. Report and protect modes are merged in the [open repo]({{launch.repo}}). This page covers what is built.
<!-- /teaser -->
<!-- launch -->
# Docs

Start here, then continue in the full docs at [{{launch.docs}}]({{launch.docs}}).

## Install

```sh
{{launch.install}}
```
<!-- /launch -->

## What Guard does

Agents that share one memory can overwrite each other. One agent reads a record. Another changes it. The first writes back from its old view, and the change is gone. The database accepts both writes, so nothing reports it.

Guard sits between the agents and the memory and notes what each agent has read. On a write it checks that the agent saw the latest version. Your store is not replaced or migrated.

- **Built:** report mode, protect mode, stale reads, a Python client (sync and async), a LangGraph store wrapper, and write reservations on the ledger check (server side).
- **Next:** the Python client reserves by default, then the audit report. A Postgres adapter is planned.
- **Not yet:** a published package. Nothing is on PyPI.

## Report mode

Report mode is the default. The write goes through, and the answer says what was stale. Each agent run uses its own `session_id`.

```http
POST /v1/remember
{ "session_id": "planner-3f9a", "text": "Plan: ship Friday.", "entities": ["task-42"] }
```

An example answer, when a teammate changed `task-42` after this agent read it:

```json
{
  "id": "fact-118",
  "entities": ["task-42"],
  "version": 19,
  "replayed": false,
  "stale_writes": [
    { "entity": "task-42", "seen": 17, "latest": 19, "by": "coder-81c0" }
  ]
}
```

| Field | Meaning |
| --- | --- |
| `entity` | The record that changed. |
| `seen` | The version this agent had read. |
| `latest` | The newest version. |
| `by` | The session that wrote it. |

The same item shape appears in three lists. All are left out when empty.

- `stale_writes`: records this write is about.
- `stale_reads`: records the write relied on. Name them in `based_on`.
- `unchecked`: record ids only. A teammate wrote them and this agent never read them, so Guard cannot check.

Source: [ADR-012]({{launch.repo}}/blob/main/docs/adr/012-guard-stale-writes-shadow.md), [API contract]({{launch.repo}}/blob/main/api/openapi.yaml).

## Protect mode

Protect mode refuses a stale write before it reaches the store. The answer is `409 stale_write` and `retryable` is `false`: sending the same write again is just as stale.

```json
{
  "error": {
    "code": "stale_write",
    "retryable": false,
    "stale_writes": [
      { "entity": "task-42", "seen": 17, "latest": 19, "by": "coder-81c0" }
    ]
  }
}
```

The agent then:

1. Reads the records in `stale_writes` again.
2. Rebuilds its fact from what they say now.
3. Writes again.

## Known limits

Guard is not airtight. We would rather say so.

- **One round trip.** Two writes whose checks both run before either is recorded can both pass. In our own synthetic demo on a laptop, protect mode still left 23 lost updates.
- **Writes that skip BAiD are not seen.** Guard only knows what goes through it.
- **Only what it saw.** A record the agent never read through BAiD comes back as `unchecked`. A dependency not named in `based_on` is not checked.
- **A restart forgets.** What each agent had read is held in memory. Serve each tenant from one BAiD process.
- **The wrapper's window is closing.** A store wrapper's check can now reserve the write it lets through, so of two checks on one record only one passes ([ADR-017](https://github.com/froth-labs/BAiD/blob/main/docs/adr/017-record-the-write-on-check.md), built in the server). The Python wrapper starts using it next; until then its window covers the store write and the report back.

Details: [ADR-012]({{launch.repo}}/blob/main/docs/adr/012-guard-stale-writes-shadow.md), [ADR-014]({{launch.repo}}/blob/main/docs/adr/014-ledger-api-for-wrappers.md).

## Python client and LangGraph

**Preview.** Built and tested in the repo. Not published.

<!-- launch -->
```sh
pip install "baid[langgraph]"
```

<!-- /launch -->
One session per agent. In protect mode a refused write raises `StaleWriteError` with the records that changed.

```python
from baid import AsyncClient, StaleWriteError

async with AsyncClient() as baid, baid.session("planner") as planner:
    await planner.recall("When does Acme renew?", entity_ids=["acme"])
    try:
        await planner.remember("Acme renews on 1 March 2027.", entities=["acme"])
    except StaleWriteError as e:
        ...  # recall e.entities, rebuild the fact, write again
```

`BaidStore` wraps the LangGraph store you already use. One wrapper per agent, so one session per agent.

```python
from langgraph.store.memory import InMemoryStore
from baid.langgraph import BaidStore

shared = InMemoryStore()
planner = BaidStore(shared, "planner")
coder = BaidStore(shared, "coder")
```

If BAiD is unreachable, writes still go through, unchecked, and are counted.

Source: [python/]({{launch.repo}}/tree/main/python), [five LangGraph agents on one store]({{launch.repo}}/blob/main/python/examples/langgraph_team.py), [ADR-015]({{launch.repo}}/blob/main/docs/adr/015-sdk-behaviour.md).

<!-- teaser -->
## The waitlist API

This endpoint works today. A person, or an agent acting for one, joins the waitlist with it.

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

## When Guard is the wrong tool

- **One agent.** Nobody else writes, so nothing is overwritten.
- **Append-only logs.** Nothing is updated, so nothing is written over.
- **Writes that skip BAiD.** Guard cannot see them.
:::

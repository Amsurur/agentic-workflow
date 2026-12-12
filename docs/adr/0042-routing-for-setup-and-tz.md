# ADR-0042: The routing table gains the setup and TZ-review skills — review-tz on sonnet, init-project on sonnet · low

- **Status:** proposed
- **Date:** 2026-10-22

## Context
ADR-0024 routes `/discover` and `/write-tz` to opus and reviewer agents to opus, but says nothing about two skills
change 003 adds: `/aw:init-project` (asks a few questions and runs a script) and `/aw:review-tz` (runs the
`tz-reviewer` agent, shows its findings, asks for approval). The CI test for 003-AC19 needs a sourced value for each.

## Decision
Add to the ADR-0024 table:

| Flow step | model | effort |
|---|---|---|
| `/aw:init-project` | sonnet | low |
| `/aw:review-tz` (the skill that orchestrates) | sonnet | medium |
| `tz-reviewer` agent | opus | high (already covered by "reviewer agents") |

The judgement of a TZ review lives in the agent, so the orchestrating skill does not need opus — the same split as
`/aw:verify` (sonnet) running the opus review lenses.

## Alternatives considered
- **`review-tz` on opus** — spends Pro limits on reading a findings file and asking a question.
- **`init-project` on opus** — its output is written by a deterministic script; the model only asks questions.

## Consequences
- `evals/skills/static.test.mjs` enforces these values; ADR-0024 stays as written and is read together with this one.

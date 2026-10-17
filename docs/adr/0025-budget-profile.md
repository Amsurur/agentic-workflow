# ADR-0025: A per-user budget profile (pro / max / api) scales review lenses, eval runs, parallelism and background work

- **Status:** accepted
- **Date:** 2026-10-17

## Context
The user is on Pro; other developers on the same project may be on Max or the API. Cost is a property of the person's
subscription, not of the project.

## Decision
A user-level setting (`~/.claude/agentic-workflow.yaml`, key `budget:`; default `pro`):

| | `pro` | `max` / `api` |
|---|---|---|
| Review lenses (ADR-0021) | M: 2 merged lenses (AC + Must NOT/security, standards + tests); L: 4 | always 4 |
| Runs per LLM eval (ADR-0022) | 3 | 5 |
| Parallel implementers (ADR-0026) | off | opt-in |
| Background routines (ADR-0027) | nightly only | scheduled |

This refines ADR-0021 and ADR-0022 for the `pro` profile; those ADRs stay as written for `max`/`api`.

## Alternatives considered
- **Budget in `workflow.config.yaml`** — wrong scope: two developers on one project can have different plans.
- **One fixed setting** — either too expensive for Pro or too weak for Max.

## Consequences
- Skills read the profile at start; `/workflow-check` shows it.

# ADR-0006: Context layers — a small always-loaded CLAUDE.md, docs readable whole, area rules in folder CLAUDE.md files

- **Status:** accepted
- **Date:** 2026-10-10

## Context
Everything always in context is paid for on every turn and competes for attention; quality drops as context grows.
In the pilot: CLAUDE.md is ~8 KB, docs/ is 516 KB with 11 files over 15 KB, which forced a "never read whole —
grep + offset" rule. Context limits are hit fairly often.

## Decision
Each kind of knowledge has one home and one loading mode:

| Knowledge | Home | Loaded |
|---|---|---|
| Identity, commands, hard rules that no machine can check | `CLAUDE.md` (≤ ~150 lines) | always |
| Flow rules and procedures | plugin skills | on invocation |
| Truth about the system | `specs/<capability>.md` + glossary | on demand |
| Why something was decided | `docs/adr/` | via index / grep |
| Area-specific rules and traps | `CLAUDE.md` inside that folder | when working there |
| Where we are | `PROGRESS.md` + active `changes/` | session start (ADR-0008) |
| History | `changes/archive/`, `docs/archive/` | grep only |

Rules:
1. Project `CLAUDE.md` contains: what the project is (≤3 lines), where commands live (`workflow.config.yaml`),
   hard rules each with a one-line *why*, a "where to find what" map, a pointer to current state.
   Flow rules are not repeated there — they live in the plugin.
2. **Readable-whole rule:** any doc the agent needs must be readable in one go (target ≤ ~15 KB). If it grows
   beyond that, split it by capability. Needing a "never read whole" rule is the signal to split.
3. Research and review run in subagents (isolated windows) and return summaries.
4. Rules that a machine can check (lint, test, hook) are removed from prose (ADR-0010).

## Alternatives considered
- **One big CLAUDE.md** — paid every turn, rules dilute each other.
- **Big docs + grep discipline (pilot)** — works, but costs searches and misses context around the hit.

## Consequences
- `/init-project` generates a short CLAUDE.md; a check warns when it exceeds the budget.
- `specs/` files are split as they grow.

# ADR-0027: Background routines run evals nightly only when skills/agents changed, and /improve weekly — they only ever open PRs

- **Status:** accepted
- **Date:** 2026-10-17

## Context
The user wants the workflow to improve without manual triggering. On Pro, scheduled work draws on the same limits.

## Decision
- **Nightly:** evals (ADR-0022) — **only if `skills/` or `agents/` changed that day**; otherwise nothing runs.
- **Weekly:** `/improve` (ADR-0016) reads the logs and opens a PR to agentic-workflow with proposed ladder fixes.
- Routines **never merge, never push to `main`/`dev`**, and never change a project; output is a PR or a report.
- Kept small and scheduled at night for `budget: pro` (ADR-0025).

## Alternatives considered
- **Manual only** — the loop stalls.
- **Routines that apply changes** — silent self-modification, rejected in ADR-0016.

## Consequences
- Implemented as scheduled Claude Code routines; the schedule is part of the plugin's setup docs.

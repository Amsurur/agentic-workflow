# ADR-0043: `check.mjs doctor` takes the role of /workflow-check — a script, not a skill

- **Status:** proposed
- **Date:** 2026-10-22

## Context
ADR-0007 says "`/workflow-check` runs every command once to prove it works", and ADR-0017 / ADR-0025 expect it to show
setup facts. Running commands and checking folders needs no judgement; a skill would spend model calls on it, and it
could not be tested in CI.

## Decision
- The check is a subcommand of the existing CLI: `node scripts/check.mjs doctor [--dir] [--json]`.
- It validates `workflow.config.json`, checks the skeleton folders, runs each command in `commands` once — skipping
  templated ones (containing `{file}`) as `SKIP` — and prints one `OK | FAIL | SKIP <item>` line per check; exit 1 on any `FAIL`.
- `/aw:init-project` ends with it and presents `FAIL` lines as next steps. There is no `/workflow-check` skill.

## Alternatives considered
- **A `/aw:workflow-check` skill** — model cost for a deterministic job; untestable in CI.
- **Both** — two names for one thing.

## Consequences
- Where ADR-0007, ADR-0017 and ADR-0025 say `/workflow-check`, read `check.mjs doctor`.
- The budget profile is plugin `userConfig` (ADR-0039) and is not visible to scripts, so doctor does not print it.

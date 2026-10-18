# ADR-0029: Stack profiles ship token-hygiene defaults — code-intelligence plugins, a test-output filter hook, compaction instructions

- **Status:** accepted
- **Date:** 2026-10-17

## Context
Context limits are hit often (ADR-0008) and the user is on Pro. The Claude Code cost guidance names concrete savings:
code-intelligence (LSP) plugins replace grep-and-read exploration; a PreToolUse hook can filter test output to failures;
CLAUDE.md can carry instructions for what compaction should keep.

## Decision
Each stack profile provides:
- the matching **code-intelligence plugin** (e.g. TypeScript for `web`), recommended at `/init-project`;
- a **test-output filter** hook: test commands from `workflow.config.yaml` return only failures (+ a summary line);
- a **"Compact instructions"** section in the generated CLAUDE.md: keep the active change, current task, failing tests and decisions.
Plus the routing of ADR-0024 and the subagent isolation of ADR-0026.

## Alternatives considered
- **Leave it to each project** — every project relearns the same savings.

## Consequences
- The filter must never hide a failure; it is covered by hook evals (ADR-0022).

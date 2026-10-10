# ADR-0011: Agent-facing artifacts in English; client-facing artifacts in the project's ui_language

- **Status:** accepted
- **Date:** 2026-10-10

## Context
Projects serve clients in Russian (and possibly other languages); the agent and code work best in one consistent language.

## Decision
- **English:** CLAUDE.md, skills, agents, hooks, ADRs, plans, specs/ capability docs, code, comments, this template's docs.
- **`project.ui_language`** (from `workflow.config.yaml`): the TZ, feature `spec.md` (goal, ACs, Must NOT), UI strings,
  anything the client reads or approves.
- Chat with the user may be in any language.

## Alternatives considered
- **Everything in Russian** — mixes languages in code and prompts; skills are not portable to non-Russian projects.
- **Everything in English** — the client cannot approve a TZ or AC they can't read.

## Consequences
- Templates for TZ and spec carry section headings in both languages or are generated per `ui_language`.

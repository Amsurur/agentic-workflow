# ADR-0015: Reviewer agents are read-only, run on the strongest model, and see artifacts but never the author's chat

- **Status:** accepted
- **Date:** 2026-10-13

## Context
In the pilot, `spec-auditor` and `permission-reviewer` have no `tools:` restriction, so they can edit what they review.
A reviewer that can "fix" findings is no longer independent. Review is cheaper than a rewrite.

## Decision
- `tz-reviewer`, `spec-reviewer`, `code-reviewer` (and any future reviewer):
  - `tools: Read, Grep, Glob` (+ read-only Bash for running tests if needed) — never Write/Edit;
  - `model:` the strongest available model;
  - input: artifacts only (TZ / spec / plan / diff / Must NOT) — never the author's conversation or reasoning;
  - output: findings per item (per requirement or per AC), each with severity and location; no fixes.
- The author agent fixes; the reviewer runs again.

## Alternatives considered
- **Same model as the author** — cheaper, but shares the author's blind spots.
- **Reviewer allowed to fix** — mixes roles; fixes go unreviewed.

## Consequences
- Prompt and output format are designed in topic 4 together with evidence.
- Pilot follow-up: add `tools:` restrictions to the pilot's reviewer agents.

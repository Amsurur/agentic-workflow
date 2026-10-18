# ADR-0037: PR bodies and Artifact walkthroughs are written in Russian, the user's language

- **Status:** accepted
- **Date:** 2026-10-18

## Context
ADR-0011 puts agent-facing artifacts in English. PR bodies and Artifact walkthroughs (ADR-0030) exist so the user can
understand what was done; the user asked to keep them in Russian.

## Decision
Refines ADR-0011 and ADR-0030: PR bodies and `/explain-change` Artifacts are written in the user's language — Russian
for this user. Code, commit messages, ADRs and skills stay English. The language comes from a user-level setting
(`~/.claude/agentic-workflow.yaml`, key `explain_language`, default `ru`) so another developer can choose their own.

## Alternatives considered
- **English PRs (ADR-0011 as written)** — the reader for whom the PR is written understands it less well.

## Consequences
- The PR-body template carries section headings in both languages and picks by `explain_language`.

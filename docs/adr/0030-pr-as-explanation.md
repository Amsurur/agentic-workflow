# ADR-0030: A PR explains the change in full — generated body, a screenshot per visible AC, and an Artifact walkthrough for L features

- **Status:** accepted
- **Date:** 2026-10-17

## Context
The user wants every PR to explain in detail what was done and how — with screenshots — so they can understand it
without reading the code, and asked whether an Artifact walkthrough is worth it.

## Decision
1. **PR body — always**, generated from `spec.md` + the completion report (ADR-0009), never from memory:
   - What and why (goal, R-IDs) · How (approach, decisions, ADRs)
   - **Per-AC table:** status + evidence (test name, screenshot)
   - Deviations and "Not done" · How to check it by hand · Risks · Files changed by area
2. **Screenshots — one per UI-visible AC**, taken during the `/verify` browser walk (before/after when behaviour changes),
   committed to `changes/NNN/evidence/` and linked from the PR. The screenshot *is* that AC's evidence and stays with
   the archived change.
3. **Artifact walkthrough — for L features and on demand** (`/explain-change NNN`): an interactive page that walks
   through the change step by step. Not for every PR (cost on `budget: pro`).
4. Applies to this template repo too: changes go through a branch + PR with such a body.

## Alternatives considered
- **Short PR + read the diff** — the user can't follow what was done.
- **Artifact for every PR** — expensive on Pro; a good PR body covers M features.
- **Screenshots pasted into GitHub only** — lost from the repo; not part of the evidence trail.

## Consequences
- `/verify` must capture screenshots for web/mobile profiles; backend profiles use request/response excerpts instead.

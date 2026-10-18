# ADR-0034: Implementation starts in a fresh session after gate 3, with /goal set to "evidence-check passes"

- **Status:** accepted
- **Date:** 2026-10-18

## Context
The official guidance: after an interview and a written spec, start a fresh session to execute — clean context focused
on implementation. It also offers `/goal`: a condition re-checked after every turn until it resolves. Our state already
lives in files (ADR-0008), so a fresh session loses nothing.

## Decision
- After gate 3, `/implement` runs in a **new session** (or after `/clear`); the SessionStart hook injects the active change.
- `/implement` sets a `/goal`: "all tasks in `changes/NNN/plan.md` are ticked and `evidence-check.sh NNN` passes".
  The Stop hook (ADR-0014) remains the deterministic backstop.

## Alternatives considered
- **Implement in the planning session** — context full of discussion and rejected options.

## Consequences
- Planning and implementation are naturally separate sessions; the plan file is the only hand-over.

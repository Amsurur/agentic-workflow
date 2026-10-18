# ADR-0036: Auto mode is the normal mode for implementation; hooks provide the safety; plan mode is optional

- **Status:** accepted
- **Date:** 2026-10-18

## Context
Boris Cherny reportedly moved from plan mode to auto mode as models got better, and expects plan mode to have a limited
lifespan. Our gates live in files (spec.md, plan.md with `status: approved`), not in an interface mode. Auto mode uses a
classifier to block risky actions while routine work proceeds without prompts.

## Decision
- Gates 1–3 are enforced by files + hooks (ADR-0014); **plan mode is not required** by any step. It stays available
  as a personal preference while discussing.
- `/implement` runs in **auto mode**; protected paths (permissions deny), the source gate and the Stop hook are the safety rails.
- "Don't plan" is never read as "skip the spec": for M/L work the spec and plan remain; only S work skips them
  ("if the diff fits in one sentence, skip the plan").

## Alternatives considered
- **Mandatory plan mode** — ties our process to an interface mode the tool's creator expects to fade.
- **Manual approval of every edit** — the user becomes the verification loop again.

## Consequences
- Hooks must be reliable enough to run unattended — covered by hook evals (ADR-0022).

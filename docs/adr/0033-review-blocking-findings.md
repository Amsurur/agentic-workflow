# ADR-0033: Only findings that affect correctness or stated requirements block; all other review findings are optional

- **Status:** accepted
- **Date:** 2026-10-18

## Context
The official Claude Code guidance warns: a reviewer prompted to find gaps will usually report some even when the work
is sound; chasing every finding leads to over-engineering (extra abstraction, defensive code, tests for impossible cases).
ADR-0021's verification pass removes unfounded findings but not low-value ones.

## Decision
Refines ADR-0021. Each verified finding gets a class:
- **blocking** — breaks an AC, violates Must NOT, a security/permission hole, or a real bug with a failure scenario;
- **optional** — style, naming, "could be cleaner", speculative edge cases outside the spec.
Only blocking findings stop gate 4. Optional findings are listed once in the report; the author fixes them only if
cheap, and never adds code for cases the spec doesn't require.

## Alternatives considered
- **Fix everything** — over-engineering, wasted Pro usage.

## Consequences
- Lens prompts end with: "flag only gaps that affect correctness or the stated requirements as blocking".

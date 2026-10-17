# ADR-0021: Code review is four parallel lenses, then a verification pass, then a per-AC verdict

- **Status:** accepted
- **Date:** 2026-10-17

## Context
Self-review in the same session checks the author's reasoning, not the code. A single general reviewer misses more
than narrow ones. Reviewers also hallucinate findings; unverified noise makes humans stop reading reviews.

## Decision
```
inputs: diff + spec + plan + Must NOT   (never the author's chat — ADR-0015)
  ├─ lens 1: AC conformance
  ├─ lens 2: Must NOT / security / permissions        parallel, read-only,
  ├─ lens 3: project standards                        strongest model
  └─ lens 4: test quality (incl. every changed test — ADR-0019)
        ▼
VERIFY: every finding needs file:line + a concrete failure scenario; findings without both are dropped
        ▼
VERDICT per AC: ✅ met / ❌ not met / ⛔ violates Must NOT  + findings ranked by severity
```
- Lens prompts start from "defects exist — find them", not "check whether it's fine".
- The author fixes; the review re-runs on the new diff.
- Basis: the existing `code-review` skill (standards + spec lenses in parallel), extended to four lenses + verification.

## Alternatives considered
- **One general reviewer** — broader, shallower.
- **No verification pass** — false positives erode trust in review.

## Consequences
- Review output feeds the completion report (ADR-0009) and `.workflow/log.jsonl` (ADR-0016).
- Lens quality is measured by the seeded-bug evals (ADR-0022).

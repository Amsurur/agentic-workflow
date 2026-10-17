# ADR-0022: The workflow itself is tested with evals; thresholds come from a measured baseline; incidents become eval cases

- **Status:** accepted
- **Date:** 2026-10-17

## Context
Without evals the improvement loop (ADR-0016) is blind: a "better" skill can silently break what worked, and nobody
knows whether reviewers or notes actually work (the pilot's Gotchas.md case).

## Decision
| What | Grader | Runs on |
|---|---|---|
| Hooks and scripts | unit tests: "branch X + plan status Y + write Z → block / allow" | every PR to agentic-workflow (free) |
| Reviewer agents | **seeded-bug suite**: a known-good change with injected defects (missing permission gate, unimplemented AC, Must NOT violation); measure recall and precision | PRs touching `agents/` or `skills/` |
| `/discover`, `/write-tz`, `/spec`, `/plan` | **golden examples**: a scripted interview/input → code checks (structure, IDs, EARS) + LLM judge with a rubric (no invention without `[ASSUMPTION]`, ACs testable) | PRs touching `skills/` |

Rules:
- Each LLM eval runs **N = 5** times; the score is the pass rate.
- **Thresholds are measured, not invented:** the first run sets the baseline; a drop of more than 10 points
  below baseline is a regression and blocks the merge.
- **Every confirmed incident in `.workflow/log.jsonl` becomes a permanent eval case.**
- Evals live in `evals/` in this repo. Tooling (`claude plugin eval`, skill-creator evals, or a small runner) is chosen at build time.

## Alternatives considered
- **Manual spot checks only** — no regression signal.
- **Run LLM evals on every PR** — cost without benefit for docs-only or script-only changes.

## Consequences
- A change to a skill or agent is merged only with its eval results attached to the PR.
- Human spot check: 3 random real outputs per month.

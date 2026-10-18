# ADR-0032: The implementation model depends on the budget profile — opus on max/api, sonnet with escalation on pro, compared with /usage

- **Status:** accepted
- **Date:** 2026-10-18

## Context
Boris Cherny uses the most capable model at maximum effort, arguing that a weaker model costs more overall through
corrections. ADR-0024 routes implementation to sonnet to protect Pro limits. Both can be right depending on budget.

## Decision
Refines ADR-0024 for implementation (`/implement`, `implementer`):
- `budget: max` / `api` → **opus** (effort medium).
- `budget: pro` → **sonnet** (effort medium), escalate a task to opus after `BLOCKED` or two failed checks (ADR-0024).
- After the first 5 features in the sandbox and the pilot, compare total usage per feature (`/usage` attribution) and
  correction count per feature for both settings; if opus is not more expensive in practice, `pro` switches to opus too.

## Alternatives considered
- **Opus always** — may exhaust Pro limits mid-feature.
- **Sonnet always** — may cost more through corrections; unmeasured.

## Consequences
- The routing choice becomes an experiment with a recorded result, not a belief.

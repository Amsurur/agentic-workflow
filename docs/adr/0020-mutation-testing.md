# ADR-0020: Mutation testing is a stack-profile option, limited to critical paths

- **Status:** accepted
- **Date:** 2026-10-17

## Context
A green test suite can still assert nothing. Mutation testing (e.g. Stryker for JS) breaks the code on purpose and
checks that tests fail; surviving mutants show weak tests. It is slow, so it can't run everywhere.

## Decision
`workflow.config.yaml` gains:
```yaml
quality:
  mutation:
    tool: stryker                 # per stack profile
    paths: [src/lib/payments/, src/lib/permissions/, src/lib/status/]
    threshold: 70                 # % of mutants killed
```
- `/verify` runs it **only when the diff touches `paths`**, never on every write.
- A weekly full run in CI.
- Below threshold → a `⚠️` row in the completion report listing the surviving mutants.

## Alternatives considered
- **Whole codebase on every PR** — too slow and costly.
- **Not at all** — leaves "green but empty" tests undetected where mistakes cost most (money, permissions, statuses).

## Consequences
- Each profile names its mutation tool; projects choose the critical paths at `/init-project`.

# ADR-0019: Test policy — every AC has an ID-named integration test, the red test is committed first, test changes are declared

- **Status:** accepted
- **Date:** 2026-10-17

## Context
Agents write plausible code with no internal signal of being wrong; a test is the executable spec that gives them
one. Typical agent test failures: fixing the test instead of the code, tests that assert nothing, testing
implementation instead of behaviour, tests written after the code. In the pilot: 172 test files for 821 source
files, 6 e2e specs not run in CI, and zero tests linked to an AC.

## Decision
1. **Every AC is closed by an integration (behaviour-level) test** whose name carries the ID: `it('[003-AC2] …')`.
   Unit tests are for pure logic (calculations, status rules, formatters).
2. **e2e only for critical scenarios of L features** (sign-in, payment, booking …), and **e2e runs in CI**.
3. **Red first, visible in git:** `test(003): T3 red — [003-AC2]` is committed before the code commit for that task.
4. **Changing a test during implementation is allowed, but declared:** the report lists it as
   `↔ changed test [003-AC2]: <why>`; the reviewer's test-quality lens inspects every changed test's diff;
   the Stop hook treats an undeclared change to a red-commit test as unfinished work.

## Alternatives considered
- **Block any edit to red tests** — sometimes the test is genuinely wrong; a hard block teaches the agent to route around it.
- **Coverage % target** — measures lines executed, not behaviour asserted.

## Consequences
- `evidence-check.sh` can match tests to ACs by ID; `/verify` can check red-before-green ordering from `git log`.
- Pilot follow-ups: put e2e in CI; use AC IDs in new test names.

# ADR-0004: Acceptance criteria in EARS with IDs; traceability R-ID → AC → task → test → evidence

- **Status:** accepted
- **Date:** 2026-10-02

## Context
In the pilot, ACs are free text and not linked to tests; "done" is judged by eye.

## Decision
- ACs are written in EARS, in the project's `ui_language` (ADR-0011). English patterns:
  - `WHEN <event>, THE SYSTEM SHALL <response>`
  - `WHILE <state>, THE SYSTEM SHALL …`
  - `IF <unwanted condition>, THEN THE SYSTEM SHALL …`
  - `WHERE <feature is enabled>, THE SYSTEM SHALL …`
  Russian equivalents: `КОГДА … СИСТЕМА ДОЛЖНА`, `ПОКА …`, `ЕСЛИ … ТО …`, `ГДЕ …`.
- ID: `<feature number>-AC<n>` (e.g. `003-AC2`); each AC references an R-ID from the TZ.
- The plan contains a coverage matrix "AC → task → how it is proven".
- Test names contain the ID: `it('[003-AC2] …')` — so a script can find the test for each AC.
- `status: done` is only possible when every AC is closed in `evidence.md`.

## Alternatives considered
- **Given/When/Then** — good for scenarios but wordier; can be used inside tests.
- **Free text (pilot)** — cannot be checked automatically.

## Consequences
- The "analyze" check (gate 3) and the "evidence" check (gate 4) can be scripts, not only agent opinion.

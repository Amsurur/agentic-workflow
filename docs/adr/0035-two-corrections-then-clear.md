# ADR-0035: After two failed corrections on the same issue, clear the session and restart with a better prompt

- **Status:** accepted
- **Date:** 2026-10-18

## Context
The official guidance: after correcting Claude twice on the same issue, the context is cluttered with failed approaches;
a clean session with a more specific prompt almost always outperforms a long one with accumulated corrections.

## Decision
- The correction detector (ADR-0023) counts corrections per topic in a session; on the second one it suggests:
  "two corrections on this — `/note` it, then `/clear` and restart from the plan with a sharper prompt".
- `/clear` is safe because state is in files (ADR-0008); the `/note` entry carries the lesson into the retro.

## Alternatives considered
- **Keep correcting** — each turn pays for the polluted context and repeats the failed approach.

## Consequences
- Session rules in the generated CLAUDE.md include this line.

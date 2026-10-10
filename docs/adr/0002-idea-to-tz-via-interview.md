# ADR-0002: A TZ is built from an idea by interview, not generation; anything the agent inferred is marked [ASSUMPTION]

- **Status:** accepted
- **Date:** 2026-10-02

## Context
In most future projects the client brings only an idea and the user writes the TZ. If the agent "writes the TZ"
itself, it fills gaps with plausible business logic before the first line of code — the worst place to guess.

## Decision
1. `/discover` — the agent interviews the user one question at a time against a fixed checklist; what the user
   doesn't know goes to "questions for the client".
2. `/write-tz` — assembles the TZ in a fixed structure; anything the agent inferred is marked `[ASSUMPTION]`.
3. A TZ cannot be approved while any `[ASSUMPTION]` or open question remains.
4. Requirements have IDs `R-NNN`. After approval the TZ changes only through a change request
   `tz/changes/CR-NNN.md` + a new version.
5. A ready-made client TZ (as in PropTech) is stored read-only and goes through the same review gate.

## Alternatives considered
- **Agent writes the TZ, human reads it** — humans are bad at spotting plausible inventions while reading.
- **BMad Analyst + PM personas** — the same interview idea, heavier; we keep the checklist, not the personas.

## Consequences
- Discovery costs the user time, but the TZ is theirs, not the model's.
- Needs a skill based on `grilling` with a discovery checklist.
- The TZ is written in the project's `ui_language` (ADR-0011).

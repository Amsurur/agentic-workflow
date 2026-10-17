# ADR-0023: User corrections are captured both explicitly (/note) and automatically, and confirmed at the retro

- **Status:** accepted
- **Date:** 2026-10-17

## Context
The improvement loop (ADR-0016) needs the user's corrections ("no, not like that"). Explicit commands get forgotten;
automatic detection misfires.

## Decision
- **`/note <what was wrong>`** — explicit, trusted entry in `.workflow/log.jsonl`.
- **Auto-detection** — a UserPromptSubmit hook matches correction signals ("нет, не так", "я же говорил", "не то",
  "wrong", "I said") and logs the message with `source: auto`.
- **Retro in `/archive`** shows `auto` entries for confirmation; confirmed ones become regular entries, rejected ones are deleted.

## Alternatives considered
- **Explicit only** — misses most corrections.
- **Auto only** — fills the log with noise.

## Consequences
- The detection patterns themselves are tuned through the same loop (false positives at retro → pattern change).

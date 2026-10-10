# ADR-0009: Completion is reported per AC from files, and a Stop hook blocks silent endings

- **Status:** accepted
- **Date:** 2026-10-10

## Context
In the pilot the user sometimes didn't notice that work was incomplete; later a review showed requested things
missing, and there was no clear report of what was and wasn't done. "Done" was a narrative from the agent's memory,
so omissions were invisible.

## Decision
1. `/implement` and `/verify` end with a report generated from `plan.md` + `evidence.md`, not from memory:
   - a table, one row per AC and per deviating task, with a status:
     `✅ done + proven` · `⚠️ done, not verified` · `❌ not done` · `↔ deviated from plan (why)`;
   - mandatory sections **"Not done"** and **"Unsure about"** (may say "nothing", never omitted).
2. A **Stop hook**: if the active change has unticked tasks or unproven ACs, the agent cannot end its turn silently —
   it is sent back to finish or to mark them explicitly as not done in the report. (Guard against loops via the
   hook's re-entry flag.)
3. The reviewer (gate 4) answers per AC against the same matrix, not with an overall impression.

## Alternatives considered
- **Free-text summary** — what was skipped simply isn't mentioned.
- **Human checks everything** — the thing the flow is meant to remove.

## Consequences
- "Done" is a computed state, not a claim.
- Reviewer prompt and evidence format are designed together (topic 4).

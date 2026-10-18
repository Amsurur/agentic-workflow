# ADR-0026: Orchestration rules — one agent by default, implementer for approved mechanical plans, briefs are file references, the orchestrator verifies

- **Status:** accepted
- **Date:** 2026-10-17

## Context
Every subagent starts cold, so multi-agent work costs several times the tokens (agent teams ≈ 7×). It pays only for
breadth, isolation, fresh eyes or a cheaper model. Its failure modes are lossy briefs, trusting a subagent's report
(the user's "silently unfinished" pain, now through two layers), and conflicting edits. The user rarely has truly
independent parts in a feature. The pilot's rule "implementer for 4+ files" is a proxy.

## Decision
- **One agent:** S work, M up to ~3 files, debugging, anything tightly coupled.
- **`implementer`:** when the plan is approved, tasks are enumerated and the work is mechanical — regardless of file count.
- **Brief = file references** (`changes/NNN/plan.md`, tasks T3–T5), never a chat summary.
- **The orchestrator never relays a subagent's claim:** it re-runs the checks and `evidence-check.sh`. A **SubagentStop**
  hook applies the same rule to subagents that the Stop hook applies to the main agent (ADR-0009, ADR-0014).
- **Parallel implementers in git worktrees:** not in v1; later opt-in (`budget: max`), only for tasks whose file sets are disjoint (checked by script from the plan).
- **Agent teams:** not used.
- Fan-out stays where it already pays: review lenses (ADR-0021), "design it twice", broad research.

## Alternatives considered
- **Parallel by default** — conflicts and token cost for features that are rarely separable.
- **File-count threshold (pilot)** — three files of hard logic should not be delegated; eight similar files should.

## Consequences
- Plans list files per task, so disjointness can be checked when parallelism is turned on.

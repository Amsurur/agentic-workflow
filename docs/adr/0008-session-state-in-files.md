# ADR-0008: Session state lives in files; a SessionStart hook re-injects it after start, resume and compaction

- **Status:** accepted
- **Date:** 2026-10-10

## Context
Context limits are hit fairly often. After compaction or a new session, "where we stopped" is lost, which leads to
silently unfinished work. The user's global rule (write `handoff.md` at ~80% context) is manual.

## Decision
1. One feature (`changes/NNN`) per session.
2. `plan.md` tasks are checkboxes; a task is ticked right after its commit. Progress is in the file, not the chat.
3. A **SessionStart hook** (on startup, resume and compact) injects a short state block: active change, its status,
   current task, next step, open blockers. It is generated from `changes/*/plan.md` + `PROGRESS.md`.
4. `handoff.md` remains the fallback for anything the files don't capture.

## Alternatives considered
- **Manual handoff only** — depends on noticing the limit in time.
- **Long memory notes** — not tied to the feature, go stale.

## Consequences
- Plan files must stay machine-readable (checkbox list with task IDs).
- The hook must stay small (≤ ~30 lines of output) or it becomes the problem it solves.

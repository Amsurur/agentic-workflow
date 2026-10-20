---
name: stop
description: End a working session — run the checks, update PROGRESS.md with where we stopped and the next step, propose commits, and push only after the user says go.
disable-model-invocation: true
model: sonnet
effort: low
compensates: sessions end mid-task and the next one starts blind
allowed-tools:
  - Bash(git status *)
  - Bash(git diff *)
  - Bash(git log *)
  - Bash(git add *)
  - Bash(git commit *)
---

1. Run the checks from `workflow.config.json` → `commands` (test, typecheck, lint). Report failures as they are.
2. Update `PROGRESS.md`: date, branch, active feature and its step, what was done this session, **one** next step (the exact command), blockers. Keep it short — details live in `changes/`.
3. Show `git status` and propose commits (message per logical change). Commit after the user agrees.
4. Never push to `branches.base` or a protected branch. Pushing the feature branch happens only after the user says go.
5. If tasks are open, the per-AC report must list them under "Not done" — the Stop hook checks it.

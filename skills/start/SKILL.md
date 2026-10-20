---
name: start
description: Begin a working session — show where we are (branch, active feature, statuses, current task, next step), what changed since last time, tidy merged branches, propose a plan for today and wait for "go".
model: sonnet
effort: low
compensates: after a break the agent and the user both lose track; state must be re-read from files, not remembered
allowed-tools:
  - Bash(git status *)
  - Bash(git log *)
  - Bash(git fetch --prune *)
  - Bash(git branch --merged *)
---

1. Read `PROGRESS.md` (if any), the active `changes/*/` folders (not `archive/`), and `git log --oneline -10`.
2. Show the state block the SessionStart hook produced (or rebuild it: branch → feature → spec/plan/evidence status → `done/total` tasks → next step).
3. `git fetch --prune`, then list local branches already merged into `branches.base`; offer to delete them (`git branch -d`) — only after the user agrees.
4. Propose today's plan in `${user_config.explain_language}`: 1–3 concrete steps, each naming the command (`/aw:spec`, `/aw:plan`, `/aw:implement`, `/aw:verify`, `/aw:archive`).
5. Wait for "go". Do nothing else until then.

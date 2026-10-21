---
name: archive
description: Close a verified feature — apply its delta to specs/, move changes/NNN-* to changes/archive/, show the retro from .workflow/log.jsonl, and delete the merged local branch. Last step of every feature.
argument-hint: NNN
disable-model-invocation: true
model: sonnet
effort: low
compensates: documentation drifts when updating the system truth is left to "later"
allowed-tools:
  - Bash(git mv *)
  - Bash(git add *)
  - Bash(git commit *)
  - Bash(git switch -c *)
  - Bash(git switch main)
  - Bash(git switch dev)
  - Bash(git pull --ff-only *)
  - Bash(git fetch --prune *)
  - Bash(git branch --merged *)
  - Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/check.mjs *)
---

Feature `$0`.

## Before you start
`node ${CLAUDE_PLUGIN_ROOT}/scripts/check.mjs evidence $0` must print OK and evidence.md must be `done`. Otherwise stop: `/aw:verify $0` first.

## Result this command must leave
1. **System truth updated** — apply the spec's "Delta to specs/" to `specs/<capability>.md`: ADDED → add, MODIFIED → replace, REMOVED → delete. Each spec file says at the top which changes shaped it.
2. **Folder archived** — `git mv changes/$0-<slug> changes/archive/$0-<slug>`; set spec.md `status: done`; mark the feature done in `tz/features.md` and `PROGRESS.md` when they exist.
3. **Where it is committed**
   - feature branch not merged yet (preferred) → commit `chore($0): archive` on it, so the PR carries the archive;
   - already merged → **first clean up** (step 5), then a short branch `work/<YYYY-MM-DD>-$0-archive` from the updated `branches.base`, commit there, and ask the user before pushing it and opening the PR.
4. **Retro** for the user in `${user_config.explain_language}`, from the lines of `.workflow/log.jsonl` with `"change":"$0"`: how many blocks per rule (source-gate, frozen-artifact, approval, open-tasks …), every `source: auto` correction quoted — ask which were real. Real ones → `/aw:note` them; and say which rung of the ladder (lint → test → hook → note in a folder CLAUDE.md) would stop it next time (ADR-0010, ADR-0016).
5. **Branch cleanup** (do it, don't skip it) — once merged: switch to `branches.base`, `git pull --ff-only`, `git fetch --prune`, delete the local feature branch with `git branch -d <name>` — Claude Code will ask the user (never `-D` or `-f`; if `-d` refuses, the branch isn't merged — stop and tell the user).

## Final message must include
- `Specs:` which file(s) changed · `Archive:` the commit and branch · `Retro:` the table and the corrections to confirm ·
  `Branch:` "deleted `<name>`" or "kept `<name>` because <reason>" · `Next:` push/PR question if an archive branch was created.

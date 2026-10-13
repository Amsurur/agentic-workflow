# ADR-0013: One branch per feature, `fix/` for S work, branches deleted after merge, active change read from the branch name

- **Status:** accepted
- **Date:** 2026-10-13

## Context
The pilot has 139 remote and 26 local branches, 24 of the local ones already merged into `dev`; GitHub
`delete_branch_on_merge` is off. The rule "one branch per session" creates a branch for every sitting.
The user wants history, but not branch clutter.

## Decision
- A branch is a temporary workspace, not an archive. History lives in: commits on `dev`/`main`, the merged PR on
  GitHub (kept forever, even after the branch is deleted), and `changes/archive/NNN/`.
- **One branch per feature:** `work/<YYYY-MM-DD>-<NNN>-<slug>`. Several sessions may work on one branch.
- **S work:** `fix/<slug>`.
- **Never write on `dev` or `main`.**
- **Active change = `NNN` parsed from the branch name.** No separate state file.
- **Cleanup is automatic:** `/init-project` turns on GitHub `delete_branch_on_merge`; `/archive` deletes the local
  merged branch and runs `git fetch --prune`.

## Alternatives considered
- **Branch per session (pilot)** — clutter, and a feature's work is spread across branches.
- **`.workflow/active` state file** — one more thing to keep in sync; can disagree with the branch.

## Consequences
- Hooks and the SessionStart summary derive the active change from `git branch --show-current`.
- Pilot follow-up: enable auto-delete and prune merged branches (needs explicit approval — it deletes).

# Gates — how the deterministic core behaves now

Truth about the system (ADR-0003). Changed by: `changes/001-plugin-core` (ADDED everything below).
Code: `scripts/lib/gates.mjs`, `scripts/lib/state.mjs`, `scripts/lib/checks.mjs`, `scripts/lib/corrections.mjs`; wiring: `hooks/hooks.json`.

## Activation
- Hooks act only in projects that have `workflow.config.json` (ADR-0038). Elsewhere they print nothing and write nothing.
- Every hook fails open: a crash logs `hook-error` to `.workflow/log.jsonl` (only in workflow projects) and the action proceeds.
- The active change comes from the branch: `work/<YYYY-MM-DD>-<NNN>-<slug>` → `NNN`; `fix/<slug>` → S work; `branches.protected` (default `dev`, `main`) → protected; anything else → other.

## PreToolUse (Write, Edit, MultiEdit, NotebookEdit) — checked in this order
1. **Protected paths** — `paths.protected` and `paths.generated` are never written. Patterns: `dir/` = prefix from the root; `name` = that file name at any depth; `*` / `**` globs.
2. **Frozen artifacts** — `tz/TZ.md`, `changes/*/spec.md`, `changes/*/plan.md` whose status is `approved | in-progress | review | done`:
   - allowed: task ticks (`- [ ]` ↔ `- [x]` on `Tn` lines), anything inside `## Log`, a status change that stays frozen;
   - denied: any other body change, and a status change back to `draft` (or none). An approved TZ points to a change request (`tz/changes/CR-NNN.md`).
3. **Source gate** — files under `paths.source`:
   - `fix/…` → allowed; detached HEAD or no git → allowed;
   - `work/…-NNN-…` → allowed only when `changes/NNN-*/plan.md` is frozen (approved or later); otherwise denied with the next step (`/spec NNN` or finish `/plan NNN`);
   - protected and other branches → denied with "start a feature with `/spec NNN` or an S fix on `fix/<slug>`".
- A deny returns `permissionDecision: "deny"` with the reason, and logs `{event, rule, decision, change, detail: "<tool> <relative path>"}`.

## Stop and SubagentStop
- `stop_hook_active: true` → always allowed (no loops).
- `fix/…`: more than 2 changed files under `paths.source` vs `branches.base` (committed since merge-base + uncommitted + untracked) → block: "this is M-size — reduce to ≤2 files or move to `/spec`".
- `work/…-NNN-…` with a frozen plan, implementation started (a task is ticked or a source file changed) and unticked tasks → block, unless the last message has a "Not done" / "Не сделано" marker followed by every open task id.
- Subagents get the same rule, phrased "This subagent cannot stop silently".

## SessionStart (startup | resume | clear | compact)
Prints ≤ 30 lines (each ≤ 200 chars): session source, config problems, branch, feature folder, spec/plan/evidence status, `done/total` tasks with the current task, and the next step:
`/spec` → finish spec (gate 2) → `/plan` → finish plan (gate 3) → `/implement` (next task) → `/verify` (unproven ACs) → PR, then `/archive`.

## UserPromptSubmit
Logs a likely correction ("нет, не так", "я же говорил/сказал/просил", "(это) не то", "wrong", "I said / told you") with `source: auto` and an excerpt ≤ 200 chars. Pasted content is ignored. The prompt is never changed or blocked.

## CLIs
- `node scripts/analyze.mjs NNN [--dir <project>]` — AC without `R:`, AC with no task, AC missing from the coverage matrix, task without AC, unknown AC / task references, duplicate ids. Exit 1 on any problem.
- `node scripts/evidence-check.mjs NNN [--dir <project>]` — missing `evidence.md`, AC without a row, AC not ✅, and AC whose matrix proof names `test \`[NNN-ACn] …\`` with no such test id under `paths.tests`. Exit 1 on any problem.

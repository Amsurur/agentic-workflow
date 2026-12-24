# Gates — how the deterministic core behaves now

Truth about the system (ADR-0003). Changed by: `changes/archive/001-plugin-core` (ADDED), `changes/003-init-tz-web` (test output filter, TZ approval, R-IDs in `analyze`, guide hint).
Code: `scripts/hook.mjs` (entry point) → `scripts/lib/gates.mjs`, `state.mjs`, `checks.mjs`, `prompts.mjs`, `tz.mjs`; test filter: `scripts/test-filter.mjs`; wiring: `hooks/hooks.json`.

## Activation
- Hooks act only in projects that have `workflow.config.json` (ADR-0038). Elsewhere they print nothing and write nothing.
- Every hook fails open: a crash logs `hook-error` to `.workflow/log.jsonl` (only in workflow projects) and the action proceeds.
- The active change comes from the branch: `work/<YYYY-MM-DD>-<NNN>-<slug>` → `NNN`; `fix/<slug>` → S work; `branches.protected` (default `dev`, `main`) → protected; detached HEAD, no git, anything else → blocked for source writes. A repo with no commits yet still reports its branch.
- Paths are compared case-insensitively and through real paths (symlinks such as `lib -> src` resolve to `src/`).

## PreToolUse (Write, Edit, MultiEdit, NotebookEdit) — checked in this order
1. **Protected paths** — `workflow.config.json` and `.workflow/` (always, in code), plus `paths.protected` and `paths.generated`, are never written. Patterns: `dir/` = prefix from the root; `name` = that file name at any depth; `*` / `**` globs.
2. **Frozen artifacts** — `tz/TZ.md`, `changes/*/spec.md`, `changes/*/plan.md` whose status is `approved | in-progress | review | done`:
   - allowed: task ticks (`- [ ]` ↔ `- [x]` on `Tn` lines), anything inside the **last** existing `## Log` section, a status change between frozen statuses;
   - denied: any other body change, adding or removing a `## Log` heading, a status change back to `draft` (or none), and any edit whose result can't be computed (text not found). An approved TZ points to a change request (`tz/changes/CR-NNN.md`).
3. **Approval (001-AC18)** — a new file can't be written already approved (write it as draft first); an approving edit may change only the status line; and setting `tz/TZ.md`, `spec.md` or `plan.md` from draft to approved is allowed only when the user, in this session and after the document last changed, sent an explicit approval: «утверждаю», «утверждено», «утвердил(а)», "approve(d)", "LGTM" or "go" — not negated («не утверждаю», "not approved"), not inside pasted content. The UserPromptSubmit hook records it in `.workflow/local/approvals.json` (session id + time; keep `.workflow/local/` out of git). Accepted risks: a plain "go" meant for something else still counts; one approval in a session covers every document that hasn't changed since (e.g. «утверждаю spec и план»).
   The gate computes an edit's result the way the Edit tool does: CRLF = LF, curly = straight quotes, an empty `old_string` creates the file. An edit of an existing draft whose result still can't be computed is denied ("edit with its exact text").
4. **Source gate** — files under `paths.source`:
   - `fix/…` → allowed;
   - `work/…-NNN-…` → allowed only when `changes/NNN-*/plan.md` is frozen (approved or later); otherwise denied with the next step (`/aw:spec NNN` or finish `/aw:plan NNN`);
   - protected, other, detached and no-git → denied with "start a feature with `/aw:spec NNN` or an S fix on `fix/<slug>`".
- **TZ (003-AC14)** — `tz/TZ.md` has one more condition on top of rule 3: `check.mjs tz --for-approval` must find nothing in the text about to be written. Otherwise the approval is denied, even after the user's «утверждаю», and the reason names what is left ([`tz.md`](tz.md)).
- A deny returns `permissionDecision: "deny"` with the reason, and logs `{event, rule, decision, change, detail: "<tool> <relative path>"}`.

## PreToolUse (Bash) — test output filter (ADR-0041)
- A command equal to `commands.test`, or to `commands.test_one` with `{file}` replaced by one plain argument (letters, digits, `_ . / @ + -`), is rewritten through `updatedInput` to `node <plugin>/scripts/test-filter.mjs -- <command>`. The rest of the tool input is kept, and no permission decision is made: the user's permission settings still apply.
- Anything else is untouched: other commands, extra arguments, quotes, and shell operators such as pipes, `;` or `&&`.
- The filter recognises vitest, jest, node:test and playwright. It prints the failing tests and the summary (only the summary when green) and exits with the command's code. Output it doesn't recognise, or a failure it can't parse, is printed whole.
- Bash commands are not gated: a file written through the shell is not checked by the rules above.

## Stop and SubagentStop
- `stop_hook_active: true` → always allowed (no loops).
- `fix/…`: more than 2 changed files under `paths.source` vs `branches.base` (committed since merge-base + uncommitted + untracked) → block: "this is M-size — reduce to ≤2 files or move to `/aw:spec`".
- `work/…-NNN-…` with a frozen plan, implementation started (a task is ticked, or any file outside `changes/` and `.workflow/` changed) and unticked tasks → block (log detail: the open ids), unless the last message has a "Not done" / "Не сделано" marker followed by every open task id.
- Subagents get the same rule, phrased "This subagent cannot stop silently".

## SessionStart (startup | resume | clear | compact)
Prints ≤ 30 lines (each ≤ 200 chars): session source, config problems, branch, feature folder, spec/plan/evidence status, `done/total` tasks with the current task, and the next step:
`/aw:spec` → finish spec (gate 2) → `/aw:plan` → finish plan (gate 3) → `/aw:implement` (next task) → `/aw:verify` (unproven ACs) → PR, then `/aw:archive`.
The first time on a machine it adds a one-line hint about `/aw:workflow-guide` ([`project-setup.md`](project-setup.md)).

## UserPromptSubmit
Records explicit approvals (see PreToolUse rule 3) and logs `rule: approval`. Logs a likely correction ("нет, не так", "я же говорил/сказал/просил", "(это) не то", "wrong", "I said / told you") with `source: auto` and an excerpt ≤ 200 chars. Pasted content is ignored. The prompt is never changed or blocked.

## CLIs
- `node scripts/check.mjs analyze NNN [--dir <project>] [--json]` — AC without `R:`, AC with no task, AC missing from the coverage matrix, task without AC, unknown AC / task references, duplicate ids, and — when the project has `tz/TZ.md` — `R-NNN` references the TZ doesn't have (ADR and AC references are not checked). Exit 1 on any problem.
- `check.mjs tz` → [`tz.md`](tz.md); `check.mjs doctor` → [`project-setup.md`](project-setup.md); `check.mjs note` → `/aw:note` in [`feature-cycle.md`](feature-cycle.md).
- `node scripts/check.mjs evidence NNN [--dir <project>] [--json]` — missing `evidence.md`, AC without a row, AC not ✅, and AC whose matrix proof names a test (test, unit, integration, e2e, vitest, jest, playwright, cypress, pytest, xunit, mocha, «тест») while no file matching `paths.tests` contains `[NNN-ACn]`. Exit 1 on any problem.

## Log privacy
`.workflow/log.jsonl` is committed (ADR-0016): paths are project-relative, stack traces have the project and home paths replaced, and likely secrets in prompt excerpts become `[redacted]`.

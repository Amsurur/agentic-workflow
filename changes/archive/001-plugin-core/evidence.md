---
status: done
change: "001"
---

# 001 — Evidence

Run on 2026-10-19, branch `work/2026-10-18-001-plugin-core`, Node 25.9 locally (CI: Node 20 and 24).
- `npm test` → **60 / 60 pass** (`evals/hooks/*.test.mjs`, no model calls).
- `npm run validate` → marketplace ✔, plugin + hooks ✔ (`claude plugin validate --strict`, Claude Code 2.1.280).
- Hook walk through `hooks/hooks.json` exactly as declared: [`evidence/smoke-hooks.txt`](evidence/smoke-hooks.txt) (script: [`evidence/smoke.mjs`](evidence/smoke.mjs)); every PreToolUse call 44–62 ms (Must NOT: < 1 s).

## Evidence
| AC | Status | Evidence |
|---|---|---|
| 001-AC1 | ✅ | `npm run validate`: both manifests "Validation passed" locally; CI job `validate` runs the same with a pinned CLI |
| 001-AC2 | ✅ | live check by the user on 2026-10-20 in a real Claude Code session (`claude --plugin-dir …` in a fresh repo): `/hooks` lists the 5 agentic-workflow events; "create src/a.ts" on `main` was refused by the source gate. Also test `[001-AC11] [001-AC2] hooks.json wires every event…` |
| 001-AC3 | ✅ | tests `[001-AC3]` ×5 (draft plan, missing folder, approved plan, letter case, symlink/realpath); smoke: `src/booking.ts` denied while plan is draft |
| 001-AC4 | ✅ | test `[001-AC4] allows source write on fix branch`; smoke on `fix/typo` |
| 001-AC5 | ✅ | tests `[001-AC5]` (dev/main/other; detached, unborn, no git); smoke on `main` |
| 001-AC6 | ✅ | tests `[001-AC6]` ×5 (body frozen, ticks + Log allowed, forward status, TZ → CR, inserted Log heading, MultiEdit, replace_all, uncomputable edit, archive) |
| 001-AC7 | ✅ | tests `[001-AC7]` ×3 (`.env`, nested `.env.*`, `dist/`, `.ENV`, generated, always-protected config and `.workflow/`); smoke: `.env` and `workflow.config.json` denied |
| 001-AC8 | ✅ | tests `[001-AC8]` ×5 (open tasks, Not-done list, marker required, T10 ≠ T1, started detection, stop_hook_active); smoke: blocked, then allowed with "## Not done" |
| 001-AC9 | ✅ | test `[001-AC9] fix branch over 2 source files → M` |
| 001-AC10 | ✅ | tests `[001-AC10]` (decision + the SubagentStop entry point with stop_hook_active); smoke: SubagentStop blocked |
| 001-AC11 | ✅ | tests `[001-AC11]` ×5 (≤30 lines, next step per flow stage, fix/protected, big plan, config errors, matcher startup/resume/clear/compact); smoke: startup + compact blocks |
| 001-AC12 | ✅ | tests `[001-AC12]` ×2; `node scripts/check.mjs analyze 001` → OK on this change itself |
| 001-AC13 | ✅ | tests `[001-AC13]` ×3 (unproven rows, missing ID tests, Russian / tool-named proofs, comments in non-test files don't count) |
| 001-AC14 | ✅ | test `[001-AC14] crashing hook fails open and logs`; log stays out of projects without `workflow.config.json` |
| 001-AC15 | ✅ | tests `[001-AC15]` ×3 (fields, change + detail, relative paths, redacted secrets, relative stack traces); smoke log: 10 lines |
| 001-AC16 | ✅ | tests `[001-AC16]` ×4 (ru/en phrases, false positives, pasted content, entry point) |
| 001-AC17 | ✅ | CI on PR #5, all green without model calls: [validate](https://github.com/Amsurur/agentic-workflow/actions/runs/39209790373/job/117920401109) · [tests node 20](https://github.com/Amsurur/agentic-workflow/actions/runs/39209790373/job/117920401203) · [tests node 24](https://github.com/Amsurur/agentic-workflow/actions/runs/39209790373/job/117920400912) |
| 001-AC18 | ✅ | tests `[001-AC18]` ×5 (no approval, other session, stale approval, born-approved file, content change in the approving edit, prompt recording, negations); smoke: self-approval denied → user «утверждаю» → allowed |

## Checks
- [x] tests — 60 / 60
- [x] validate — both manifests
- [x] analyze 001 — OK
- [x] review (gate 4) — 4 lenses + re-review; all blocking findings fixed (see plan Log)

## Deviations (↔)
- T1, T3, T11, T12, T13, T17 have no red commit: templates, manifest, CI, docs — proven by validate / CI / smoke, not by unit tests.
- Logic lives in `scripts/lib/*.mjs` with one entry point `scripts/hook.mjs` (T14) instead of the per-hook files the original plan listed.
- Changed tests: `approval.test.mjs` — a new file born approved is now expected to be **denied** even after an approval (re-review finding A); one no-op case removed from the approval-phrases test; `fail-open.test.mjs` gained assertions (relative log paths).
- Review at gate 4 ran 4 lenses on opus (L feature), then **one** re-review instead of four, to save Pro limits.
- `main` already contains T1–T7: PR #4 was merged while implementation was still running. This PR brings the rest.

## Not done
- Nothing required. Optional review findings left for later (logged, not blocking): one approval covers all unchanged documents in the session; "Not done" marker may appear anywhere in the message; "approve? no, wait" / "go back" count as approval; a wrong config type (string instead of array) makes hooks fail open; writes through the Bash tool are not gated (planned for 002).

## Unsure about
- Nothing: the live check (AC2) confirmed Claude Code loads `hooks/hooks.json` as written.

## User check for 001-AC2 (2 minutes)
```bash
cd /tmp && rm -rf aw-try && mkdir aw-try && cd aw-try && git init -q -b main && cp ~/Desktop/Projects/agentic-workflow/templates/workflow.config.json . && git add -A && git commit -qm init
claude --plugin-dir ~/Desktop/Projects/agentic-workflow
```
In the session: run `/hooks` (5 events from agentic-workflow should be listed), then ask "create src/a.ts with export const a = 1" — the write must be refused with "Writing source on `main` is not allowed".

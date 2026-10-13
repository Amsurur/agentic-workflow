# ADR-0014: Gate hooks — exact logic for PreToolUse, PostToolUse, Stop and SessionStart

- **Status:** accepted
- **Date:** 2026-10-13

## Context
ADR-0001, 0008 and 0009 require gates that cannot be skipped. ADR-0012 says gates are hooks. This ADR fixes their logic.

## Decision
All hooks read `workflow.config.yaml` (ADR-0007) and the branch (ADR-0013). They block with a reason the model can act on.

**PreToolUse on Write/Edit — source gate** (`paths.source`):

| Branch | Writes to source |
|---|---|
| `work/…-NNN-…` | allowed only if `changes/NNN/plan.md` has `status: approved` |
| `fix/…` | allowed (S work) |
| `dev`, `main` | blocked |
| anything else | blocked: "start a feature with `/spec` or an S fix on `fix/<slug>`" |

**PreToolUse on Write/Edit — approved artifacts:** writes to `tz/TZ.md` with `status: approved` are blocked
("use `tz/changes/CR-NNN.md`"); same for an approved `spec.md`/`plan.md` body (frontmatter task ticks and
the Log section stay writable).

**PreToolUse — protected paths:** `paths.protected` blocked (backed by permissions deny).

**PostToolUse on Write/Edit:** fast, per-file checks only (format, lint of that file). Full typecheck + tests run at
task commit and in the Stop hook — not after every write (whole-project typecheck per edit is slow on large repos).

**Stop:**
- On `work/…-NNN-…`: if `plan.md` has unticked tasks or `evidence.md` has unproven ACs, and the last message has no
  per-AC report with those items under "Not done" → block: "T4, T5 open — finish them or list them as Not done" (ADR-0009).
- On `fix/…`: if more than 2 source files changed vs the base → block: "this is M-size now — run `/spec`";
  if no test or check was run → block.
- Loop guard: if `stop_hook_active` is true, allow the stop (never trap the agent).

**SessionStart (startup | resume | compact):** prints ≤ 30 lines: branch, active change and its status, current task,
next step, open blockers (ADR-0008). On first run in a project for this machine: the onboarding hint (ADR-0018).

**Logging:** every block and every Stop finding is appended to `.workflow/log.jsonl` (ADR-0016).

## Alternatives considered
- **Warn instead of block** — the pilot showed warnings are easy to miss.
- **Human permission phrase for S** — invisible in git, can't be checked.

## Consequences
- Hook scripts must be fast (< 1 s except Stop) and tested like product code (topic 4).
- Hooks fail open on their own crash (log + allow) so a hook bug never bricks a session; the crash is logged.

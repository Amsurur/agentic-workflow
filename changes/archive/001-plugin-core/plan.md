---
status: approved
change: "001"
spec: changes/001-plugin-core/spec.md
created: 2026-10-18
---

# 001 — Plan: plugin core, gate hooks, deterministic checks

## Approach
Build the deterministic layer first, because every later skill relies on it: hooks and scripts in plain Node.js
(no dependencies), driven by `workflow.config.json` and by machine-readable artifact formats defined here. Each hook
is a thin entry point over a pure function (input JSON → decision), so the logic is unit-tested with `node:test`
against fixture repositories, and CI runs it on every PR with no model calls. Hooks fail open. Skills and agents
(002) will call the same scripts.

## Decisions
- **D1 — Node.js ≥ 20, zero dependencies** for all scripts (open question 1). Pure functions in `scripts/lib/`,
  thin CLIs and hook entry points in `scripts/`.
- **D2 — `workflow.config.json`** instead of YAML (open question 2) → proposes **ADR-0038** (supersedes only the file
  format in ADR-0007), plus `schemas/workflow.config.schema.json`.
- **D3 — Fail open:** every hook entry point wraps its logic; on an exception it logs to `.workflow/log.jsonl` and
  exits 0 (no decision). We deliberately do **not** use `onFailure: "block"`.
- **D4 — Blocking mechanics:** PreToolUse returns JSON `permissionDecision: "deny"` + reason (not exit 2, so the
  reason is structured); Stop/SubagentStop return `{"decision":"block","reason":…}`; SessionStart prints plain text.
- **D5 — Hook commands use exec form** with `${CLAUDE_PLUGIN_ROOT}`, so paths with spaces stay one argument.
- **D6 — Repo root = plugin root = marketplace** (`.claude-plugin/plugin.json` + `.claude-plugin/marketplace.json`, plugin `source: "./"`).

## Contracts (machine-readable formats the scripts parse)

**workflow.config.json**
```json
{
  "version": 1,
  "project": { "name": "barbershop", "type": "web", "ui_language": "ru" },
  "commands": { "typecheck": "npm run typecheck", "lint": "npm run lint", "test": "npm run test",
                "test_one": "npx vitest run {file}", "build": "npm run build" },
  "verify": { "method": "browser", "dev_server": "npm run dev", "url": "http://localhost:5173" },
  "paths": { "source": ["src/"], "tests": ["src/**/*.test.*", "e2e/"],
             "protected": [".env", ".env.*", "dist/", "node_modules/"], "generated": [] },
  "branches": { "base": "dev", "protected": ["dev", "main"] },
  "quality": { "e2e": null, "mutation": null },
  "packages": []
}
```

**Frontmatter** (TZ, spec, plan, evidence): first block `---` … `---`, key `status:` ∈ `draft | approved | in-progress | review | done | dropped`.

**Spec AC line:** `- 003-AC2 — <EARS text> · R: R-007[, R-008]`

**Plan task line:** `- [ ] T3 — <text> · AC: 003-AC2, 003-AC3 · files: src/a.ts, src/b.ts` (`[x]` when done)

**Coverage matrix:** the first markdown table under `- [ ] T13 — `docs/GUIDE.ru.md`: glossary, folder map, scripts explained, "after a break" checklist (Russian) · AC: 001-AC11 · files: docs/GUIDE.ru.md, README.md
- [x] T14 — Consolidate scripts: one hook dispatcher `scripts/hook.mjs <Event>`, one CLI `scripts/check.mjs analyze|evidence`, lib merged to config/util/artifacts/gates/state/checks/prompts; behaviour unchanged, tests green · AC: 001-AC2, 001-AC12, 001-AC13 · files: scripts/, hooks/hooks.json, package.json, evals/hooks/
- [x] T15 — Review fixes (gate 4 blocking findings): case-insensitive + realpath paths; only the last `## Log` is exempt; workflow.config.json and .workflow/ always protected; uncomputable edit of a frozen file denied; Stop needs the Not-done marker and counts any non-changes/ file as started; unborn/detached/no-git branches blocked; evidence-check requires an ID test whenever the proof is a test; logs carry change/detail, relative and redacted; docs/schema/CI fixes; missing tests (MultiEdit, replace_all, marker, id boundary, entry points, hooks.json wiring, archive, generated) · AC: 001-AC3, 001-AC5, 001-AC6, 001-AC7, 001-AC8, 001-AC10, 001-AC11, 001-AC13, 001-AC15 · files: scripts/lib/*, evals/hooks/*, docs/*, schemas/*, .github/workflows/ci.yml
- [x] T16 — Approval signal: UserPromptSubmit records an explicit user approval (session id + time) in `.workflow/local/approvals.json`; PreToolUse allows a status change to approved (or a new approved file) only after such an approval newer than the document · AC: 001-AC18 · files: scripts/lib/prompts.mjs, scripts/lib/gates.mjs, evals/hooks/approval.test.mjs
- [x] T17 — Evidence and per-AC completion report; PR · AC: 001-AC1, 001-AC2, 001-AC17 · files: changes/001-plugin-core/evidence.md

## Coverage matrix` with columns `AC | Task | Proven by`.

**Evidence row:** table under `## Evidence` with columns `AC | Status | Evidence`; status cell starts with `✅`, `⚠️` or `❌`.

**Log entry** (`.workflow/log.jsonl`, one JSON per line):
`{"ts":"…","event":"PreToolUse","change":"003","rule":"source-gate","decision":"deny","detail":"…","source":"hook"}`
(`source`: `hook` | `auto` | `note`; `event` includes `hook-error` for fail-open crashes).

**Branch → change:** `^work/\d{4}-\d{2}-\d{2}-(\d{3})-` → `NNN`; `^fix/` → S; folder `changes/NNN-*`.

## Files
Create:
- `.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`
- `hooks/hooks.json`
- `scripts/lib/{config,branch,frontmatter,artifacts,paths,log,git}.mjs`
- `scripts/hooks/{pre-tool-use,stop,subagent-stop,session-start,user-prompt-submit}.mjs`
- `scripts/{analyze,evidence-check}.mjs`
- `schemas/workflow.config.schema.json`
- `templates/{workflow.config.json,spec.md,plan.md,evidence.md}`
- `evals/hooks/*.test.mjs` + `evals/hooks/fixtures/`
- `.github/workflows/ci.yml`
- `specs/gates.md`, `docs/adr/0038-config-as-json.md`
- `package.json` (scripts only: `test`, `validate`; no dependencies)
Modify:
- `scripts/adr-index.sh` (unchanged logic; skip `README.md` already handled), `README.md`, `docs/PLUGIN.md` (real layout), `ROADMAP.md`

## Tasks
- [x] T1 — Templates and formats: `templates/*`, `schemas/workflow.config.schema.json`, ADR-0038 · AC: 001-AC12, 001-AC13 · files: templates/, schemas/, docs/adr/0038-config-as-json.md
- [x] T2 — Core library: config loader + schema check, branch→change, frontmatter, artifact parsers (AC lines, tasks, matrix, evidence), path matching, git helpers, log writer — unit-tested · AC: 001-AC3, 001-AC12, 001-AC13, 001-AC15 · files: scripts/lib/*.mjs, evals/hooks/lib.test.mjs
- [x] T3 — Plugin manifest + marketplace; `claude plugin validate --strict` passes · AC: 001-AC1, 001-AC2 · files: .claude-plugin/*.json
- [x] T4 — PreToolUse source gate (work / fix / dev-main / other) · AC: 001-AC3, 001-AC4, 001-AC5 · files: scripts/hooks/pre-tool-use.mjs, evals/hooks/pre-tool-use.test.mjs
- [x] T5 — PreToolUse frozen artifacts + protected paths (allow task ticks and `## Log`) · AC: 001-AC6, 001-AC7 · files: scripts/hooks/pre-tool-use.mjs, evals/hooks/frozen.test.mjs
- [x] T6 — Stop + SubagentStop guard (open tasks without "Not done", fix/ grew past 2 files, `stop_hook_active` pass-through) · AC: 001-AC8, 001-AC9, 001-AC10 · files: scripts/hooks/stop.mjs, scripts/hooks/subagent-stop.mjs, evals/hooks/stop.test.mjs
- [x] T7 — SessionStart state block (≤30 lines) · AC: 001-AC11 · files: scripts/hooks/session-start.mjs, evals/hooks/session-start.test.mjs
- [x] T8 — `analyze` and `evidence-check` CLIs · AC: 001-AC12, 001-AC13 · files: scripts/analyze.mjs, scripts/evidence-check.mjs, evals/hooks/analyze.test.mjs
- [x] T9 — Fail-open wrapper + block logging in every entry point · AC: 001-AC14, 001-AC15 · files: scripts/lib/log.mjs, scripts/hooks/*.mjs, evals/hooks/fail-open.test.mjs
- [x] T10 — UserPromptSubmit correction detector · AC: 001-AC16 · files: scripts/hooks/user-prompt-submit.mjs, evals/hooks/corrections.test.mjs
- [x] T11 — `hooks/hooks.json` wiring (exec form) + `package.json` + GitHub Actions CI (node tests + validate) · AC: 001-AC2, 001-AC17 · files: hooks/hooks.json, package.json, .github/workflows/ci.yml
- [x] T12 — Smoke walk in a throwaway sandbox repo with `--plugin-dir`: trigger each hook once, record transcript excerpts in evidence; write `specs/gates.md`; update README/PLUGIN/ROADMAP · AC: 001-AC2, 001-AC3, 001-AC8, 001-AC11 · files: specs/gates.md, README.md, docs/PLUGIN.md, ROADMAP.md

- [x] T13 — `docs/GUIDE.ru.md`: glossary, folder map, scripts explained, "after a break" checklist (Russian) · AC: 001-AC11 · files: docs/GUIDE.ru.md, README.md
- [x] T14 — Consolidate scripts: one hook dispatcher `scripts/hook.mjs <Event>`, one CLI `scripts/check.mjs analyze|evidence`, lib merged to config/util/artifacts/gates/state/checks/prompts; behaviour unchanged, tests green · AC: 001-AC2, 001-AC12, 001-AC13 · files: scripts/, hooks/hooks.json, package.json, evals/hooks/
- [x] T15 — Review fixes (gate 4 blocking findings): case-insensitive + realpath paths; only the last `## Log` is exempt; workflow.config.json and .workflow/ always protected; uncomputable edit of a frozen file denied; Stop needs the Not-done marker and counts any non-changes/ file as started; unborn/detached/no-git branches blocked; evidence-check requires an ID test whenever the proof is a test; logs carry change/detail, relative and redacted; docs/schema/CI fixes; missing tests (MultiEdit, replace_all, marker, id boundary, entry points, hooks.json wiring, archive, generated) · AC: 001-AC3, 001-AC5, 001-AC6, 001-AC7, 001-AC8, 001-AC10, 001-AC11, 001-AC13, 001-AC15 · files: scripts/lib/*, evals/hooks/*, docs/*, schemas/*, .github/workflows/ci.yml
- [x] T16 — Approval signal: UserPromptSubmit records an explicit user approval (session id + time) in `.workflow/local/approvals.json`; PreToolUse allows a status change to approved (or a new approved file) only after such an approval newer than the document · AC: 001-AC18 · files: scripts/lib/prompts.mjs, scripts/lib/gates.mjs, evals/hooks/approval.test.mjs
- [x] T17 — Evidence and per-AC completion report; PR · AC: 001-AC1, 001-AC2, 001-AC17 · files: changes/001-plugin-core/evidence.md

## Coverage matrix
| AC | Task | Proven by |
|---|---|---|
| 001-AC1 | T3 | CI step `claude plugin validate --strict` (if the CLI is unavailable in CI: local run output in evidence) |
| 001-AC2 | T3, T11, T12 | smoke walk: `/hooks` listing in the sandbox |
| 001-AC3 | T2, T4 | test `[001-AC3] blocks source write when plan not approved` + smoke walk |
| 001-AC4 | T4 | test `[001-AC4] allows source write on fix branch` |
| 001-AC5 | T4 | test `[001-AC5] blocks source write on dev/main/unknown` |
| 001-AC6 | T5 | test `[001-AC6] freezes approved body, allows ticks and Log` |
| 001-AC7 | T5 | test `[001-AC7] blocks protected paths` |
| 001-AC8 | T6 | test `[001-AC8] stop blocked on open tasks; passes when listed or stop_hook_active` + smoke walk |
| 001-AC9 | T6 | test `[001-AC9] fix branch over 2 source files → M` |
| 001-AC10 | T6 | test `[001-AC10] subagent stop uses the same rule` |
| 001-AC11 | T7 | test `[001-AC11] state block ≤30 lines with branch, change, status, task, next` + smoke walk |
| 001-AC12 | T2, T8 | test `[001-AC12] analyze reports gaps and exits 1` |
| 001-AC13 | T2, T8 | test `[001-AC13] evidence-check reports unproven ACs and missing tests` |
| 001-AC14 | T9 | test `[001-AC14] crashing hook fails open and logs` |
| 001-AC15 | T2, T9 | test `[001-AC15] each block writes a log line` |
| 001-AC16 | T10 | test `[001-AC16] correction phrases logged with source auto, prompt unchanged` |
| 001-AC17 | T11, T17 | CI run on the PR (link in evidence) |
| 001-AC18 | T16 | test `[001-AC18] approval needs an explicit user approval after the last change` |

## Risks
- `claude plugin validate` may not be installable in CI (auth / early access) → fall back to a local run recorded in evidence; CI still runs all node tests.
- Hook input fields can change between Claude Code versions → parsers read fields defensively; tests use the documented shapes (`tool_input.file_path`, `stop_hook_active`, `last_assistant_message`, `source`).
- Frozen-artifact rule must not block legitimate task ticks → covered explicitly by 001-AC6 tests.
- The Stop cap (8 consecutive blocks) ends the turn anyway → the guard's message must be actionable on the first block.

## Model routing (ADR-0024, ADR-0032)
Implementation on `budget: pro`: sonnet · medium, mechanical tasks T1–T11 can go to `implementer`; the orchestrator re-runs `npm test` itself. Review at gate 4: opus, lenses merged to 2 (pro profile, but this is L → 4 lenses per ADR-0025).

## Log
- 2026-10-18 — gate 3 passed: plan approved by the user (D1 Node ≥ 20, D2 JSON config / ADR-0038 accepted).
- 2026-10-19 — gate 4 review (4 lenses) found blocking gaps; user approved scope addition T13–T17 and AC18 ("go, да"). Plan re-approved.
- 2026-10-20 — all tasks T1–T17 done; evidence complete; change 001 closed.

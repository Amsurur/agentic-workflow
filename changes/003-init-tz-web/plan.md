---
status: approved
change: "003"
spec: changes/003-init-tz-web/spec.md
created: 2026-10-21
---

# 003 — Plan: init-project, web profile, TZ commands, Barbershop sandbox

## Approach
The deterministic part of every new command lives in scripts (testable in CI): `scripts/init.mjs` writes the project
skeleton from `profiles/web/` and `templates/`, never overwriting; `check.mjs tz` and `check.mjs doctor` are new
subcommands next to `analyze` / `evidence`. Skills do only the judgement part — ask questions one at a time, write
`discovery.md` / `TZ.md`, call the reviewer, ask for approval — and then call the scripts (ADR-0031). Hooks get two
additions: a Bash PreToolUse branch that wraps the configured test commands with an output filter, and a TZ-approval
check in the existing approval rule. The sandbox walk proves the flow end to end and closes 002-AC7.

## Decisions
- D1 — **`scripts/init.mjs`** (not the skill) writes files: `--profile web --name … --ui … --base … [--dir]`, prints a created / merged / skipped list. Runs through Bash, so the PreToolUse guard on `workflow.config.json` does not apply; it only ever creates the file when absent.
- D2 — **Profile as data**: `profiles/web/profile.json` (config defaults, script-name → command map, recommended MCP and LSP plugin, CLAUDE.md fragment). `init.mjs` merges it with `templates/workflow.config.json` and detects the package manager from the lock file.
- D3 — **Test-output filter** = PreToolUse on `Bash` returning `updatedInput` with the command wrapped as `node ${CLAUDE_PLUGIN_ROOT}/scripts/test-filter.mjs -- <original>`; the filter runs the command, keeps failing tests + summary for vitest / jest / node:test / playwright, passes everything through when nothing is recognised, and exits with the child's code. Only exact matches of `commands.test` / `test_one` (with `{file}` filled) are wrapped → ADR-0041 (proposed).
- D4 — **TZ approval rule** extends gates rule 3: setting `tz/TZ.md` to `approved` also requires `checks.tz(..., {forApproval: true})` to be clean (0 assumptions, 0 open questions, no structure problems); the deny names what is left. `review-tz` additionally refuses to ask for approval while the latest `tz/review-*.md` has unresolved `[blocking]` items (an item is resolved when the line is struck through or marked `✔ fixed`).
- D5 — **Guide hint marker** `.workflow/local/guide-shown` is written by the SessionStart hook itself (scripts may write `.workflow/`; the agent may not).
- D6 — `docs/WORKFLOW.md` in a project = copy of the plugin's `docs/FLOW.md` with a "generated, do not edit" header; listed in `paths.generated`.
- D7 — **Screenshots via Playwright** (answer 2): the web profile adds `@playwright/test` as a dev dependency (download asked first) and `verify.screenshots: playwright`; `verify` writes a short script per UI-visible AC (open, act, `page.screenshot`) that can double as an e2e test named `[NNN-ACn]`; a session browser tool is used only as an extra. Sandbox (answer 1): `~/Desktop/Projects/barbershop-sandbox`, Vite + React + TS + Vitest, local git only, merge locally into `main`.
- D8 — **ADR-0042 (proposed)** adds the new skills to the ADR-0024 routing table: `review-tz` sonnet · medium (it orchestrates; `tz-reviewer` is opus · high), `init-project` sonnet · low. **ADR-0043 (proposed)**: `check.mjs doctor` takes the role of `/workflow-check` from ADR-0007 (a script, no model).
- D9 — **Client TZ** (ADR-0002 §5): `init-project --tz client <path>` copies the file unchanged into `tz/inputs/`; `write-tz` maps it into the 9 sections.

## Contracts
- `node scripts/init.mjs --profile web --name <n> --ui <lang> --base <branch> [--tz client|none] [--mcp browser,figma] [--dir <p>] [--json]` → exit 0; JSON `{created:[], merged:[], skipped:[]}`.
- `node scripts/check.mjs tz [--dir] [--json]` → problems list + `{assumptions, openQuestions}`; exit 1 on any problem.
- `node scripts/check.mjs doctor [--dir] [--json]` → one `OK|FAIL <item>` line per command / folder / config check; exit 1 on any FAIL.
- `node scripts/test-filter.mjs -- <cmd…>` → filtered output, child's exit code.
- `TZ.md` frontmatter: `status`, `version`; headings `## 1. …` … `## 9. …`; requirement line `- R-NNN [MVP|later] — …`. `features.md` table `Feature | R-IDs | Order`.
- `tz/review-<YYYY-MM-DD>.md`: `## Findings` list items `- [blocking|optional] <section / R-ID> — problem`.

## Files
Create: `scripts/init.mjs`, `scripts/test-filter.mjs`, `scripts/lib/tz.mjs`, `profiles/web/profile.json`, `templates/{CLAUDE.md,PROGRESS.md,TZ.md,features.md,discovery.md,settings.json,mcp.json}`, `skills/{init-project,discover,write-tz,review-tz,workflow-guide}/SKILL.md`, `skills/discover/checklist.md`, `agents/tz-reviewer.md`, `specs/project-setup.md`, `specs/tz.md`, `docs/adr/0041-test-output-filter.md`, `docs/adr/0042-routing-for-setup-and-tz.md`, `docs/adr/0043-doctor-replaces-workflow-check.md`, `evals/hooks/{init,tz,doctor,test-filter}.test.mjs`.
Modify: `schemas/workflow.config.schema.json` + `scripts/lib/config.mjs` (`verify.screenshots`), `skills/verify/SKILL.md` (Playwright screenshots), `scripts/check.mjs` (tz, doctor), `scripts/lib/checks.mjs` (analyze R-IDs vs TZ), `scripts/lib/gates.mjs` (Bash branch, TZ approval), `scripts/lib/state.mjs` (guide hint), `scripts/hook.mjs`, `hooks/hooks.json` (Bash matcher), `evals/skills/static.test.mjs` (routing table), `specs/gates.md`, README, GUIDE.ru, PLUGIN, FLOW, ROADMAP, `.claude-plugin/plugin.json` (0.3.0).

## Tasks
- [x] T1 — ADR-0042 (routing for new skills) + ADR-0043 (doctor replaces workflow-check) · AC: 003-AC8, 003-AC19 · files: docs/adr/0042-routing-for-setup-and-tz.md, docs/adr/0043-doctor-replaces-workflow-check.md
- [x] T2 — `profiles/web/profile.json` + templates (CLAUDE.md ≤150 lines with Compact instructions, PROGRESS, settings, mcp) + `scripts/init.mjs` (create / merge / skip, re-run no-op, package-manager detection, only existing scripts, no package.json, client TZ copy) + `verify.screenshots` in schema/config · AC: 003-AC1, 003-AC2, 003-AC3, 003-AC4, 003-AC5, 003-AC10 · files: profiles/web/profile.json, templates/*, scripts/init.mjs, schemas/workflow.config.schema.json, scripts/lib/config.mjs, evals/hooks/init.test.mjs
- [x] T3 — `check.mjs doctor` (OK / FAIL / SKIP, templated commands skipped) · AC: 003-AC8 · files: scripts/check.mjs, scripts/lib/checks.mjs, evals/hooks/doctor.test.mjs
- [x] T4 — ADR-0041 + `scripts/test-filter.mjs` (vitest, jest, node:test, playwright; pass-through when unknown) + Bash PreToolUse wrapping of exact `test` / `test_one` matches · AC: 003-AC6, 003-AC7 · files: docs/adr/0041-test-output-filter.md, scripts/test-filter.mjs, scripts/lib/gates.mjs, scripts/hook.mjs, hooks/hooks.json, evals/hooks/test-filter.test.mjs
- [x] T5 — TZ parser `scripts/lib/tz.mjs` + `check.mjs tz [--for-approval]` + templates TZ.md / features.md / discovery.md · AC: 003-AC10, 003-AC11 · files: scripts/lib/tz.mjs, scripts/check.mjs, templates/TZ.md, templates/features.md, templates/discovery.md, evals/hooks/tz.test.mjs
- [x] T6 — TZ approval deny via `--for-approval` rules; analyze reports unknown R-IDs (ADR / AC refs ignored) · AC: 003-AC14, 003-AC15 · files: scripts/lib/gates.mjs, scripts/lib/checks.mjs, evals/hooks/approval.test.mjs, evals/hooks/analyze.test.mjs
- [x] T7 — SessionStart one-time guide hint + marker · AC: 003-AC17 · files: scripts/lib/state.mjs, evals/hooks/session-start.test.mjs
- [x] T8 — Agent `tz-reviewer` + static tests for the new skills/agent · AC: 003-AC12, 003-AC19 · files: agents/tz-reviewer.md, evals/skills/static.test.mjs
- [x] T9 — Skills `init-project` (only missing questions, one at a time; calls init.mjs; MCP choice; Playwright after consent; GitHub auto-delete only with a GitHub origin and go; ends with doctor) and `workflow-guide` · AC: 003-AC1, 003-AC3, 003-AC5, 003-AC8, 003-AC16, 003-AC18 · files: skills/init-project/SKILL.md, skills/workflow-guide/SKILL.md
- [x] T10 — Skills `discover` (+ checklist), `write-tz`, `review-tz` (no approval request with blocking findings or failing `--for-approval`; approve → v1.0, commit, local tag); `verify` uses `verify.screenshots` · AC: 003-AC9, 003-AC10, 003-AC12, 003-AC13, 003-AC5 · files: skills/discover/SKILL.md, skills/discover/checklist.md, skills/write-tz/SKILL.md, skills/review-tz/SKILL.md, skills/verify/SKILL.md
- [ ] T11 — Barbershop sandbox walk 0–8 with the user (idea, interview answers, approvals); screenshots via verify; record the walk; then mark 002-AC7 ✅ and `/aw:archive 002` · AC: 003-AC20, 003-AC1, 003-AC9, 003-AC13, 003-AC16, 003-AC18 · files: changes/003-init-tz-web/evidence/walk-barbershop.md, changes/002-feature-cycle-skills/evidence.md
- [x] T12 — specs/project-setup.md, specs/tz.md, specs/gates.md and specs/feature-cycle.md deltas; docs (README, GUIDE.ru, PLUGIN, FLOW, ROADMAP); version 0.3.0 · AC: 003-AC1, 003-AC11 · files: specs/*, README.md, docs/*, ROADMAP.md, .claude-plugin/plugin.json
- [ ] T13 — Evidence, per-AC report, gate-4 review (4 lenses, L), PR in Russian · AC: 003-AC20 · files: changes/003-init-tz-web/evidence.md

## Coverage matrix
| AC | Task | Proven by |
|---|---|---|
| 003-AC1 | T2, T9, T11, T12 | test `[003-AC1] init creates the skeleton, asks only missing answers` + sandbox walk |
| 003-AC2 | T2 | test `[003-AC2] init never overwrites, merges gitignore/settings, second run changes nothing` |
| 003-AC3 | T2, T9 | test `[003-AC3] mcp.json has only chosen servers with env refs; none chosen → no file` |
| 003-AC4 | T2 | test `[003-AC4] web profile keeps only existing scripts with the lock-file package manager; no package.json → empty commands` |
| 003-AC5 | T2, T9, T10 | test `[003-AC5] screenshots playwright or none in config` + walk: download asked before install |
| 003-AC6 | T4 | test `[003-AC6] filter keeps failures and summary for vitest, jest, node:test, playwright with the exit code` |
| 003-AC7 | T4 | test `[003-AC7] unknown output and failures without parsed tests pass through; other commands untouched` |
| 003-AC8 | T1, T3, T9 | test `[003-AC8] doctor prints OK/FAIL/SKIP per item and skips {file} commands` + walk: init ends with doctor |
| 003-AC9 | T10, T11 | sandbox walk: one question at a time, «не знаю» → client list, every section filled |
| 003-AC10 | T2, T5, T10 | test `[003-AC10] TZ template and client-TZ copy pass check tz structure` + sandbox walk |
| 003-AC11 | T5, T12 | test `[003-AC11] check tz reports structure, R-ID, source and features problems; --for-approval counts assumptions` |
| 003-AC12 | T8, T10 | sandbox walk: review file with blocking/optional written and shown |
| 003-AC13 | T10, T11 | sandbox walk: no approval request while blocking findings remain; approval → v1.0, commit, local tag |
| 003-AC14 | T6 | test `[003-AC14] TZ approval denied while check tz --for-approval has problems` |
| 003-AC15 | T6 | test `[003-AC15] analyze reports R-IDs missing from the TZ and ignores ADR refs` |
| 003-AC16 | T9, T11 | walk: no GitHub remote in the sandbox → step skipped with a reason |
| 003-AC17 | T7 | test `[003-AC17] guide hint is shown once and the marker is written` |
| 003-AC18 | T9, T11 | walk: `/aw:workflow-guide` in the sandbox names features, steps and the next command |
| 003-AC19 | T1, T8 | test `[003-AC19] new skills and tz-reviewer follow routing and read-only rules` |
| 003-AC20 | T11, T13 | sandbox walk record: discovery without empty sections, `check.mjs tz --for-approval` OK, review file, tag `tz-v1.0`, `analyze 001` OK against the TZ, screenshots in `changes/001-*/evidence/` |

## Risks
- `updatedInput` on Bash PreToolUse may behave differently across Claude Code versions → the filter is opt-out (no wrap on any error, fail open) and covered by a live check in the sandbox.
- The sandbox needs `npm install` (Vite, React, Vitest, Playwright browsers ~150 MB) → asked before download.
- The walk costs Pro limits (opus for discover / write-tz / spec / plan / reviewers) → one walk, M-size feature 001, 2 lenses.
- Skills are prompts; behaviour of `discover` (never answering for the user) is checked only in the walk this time; plugin evals for it are a later change.

## Model routing (ADR-0024, ADR-0032)
`discover`, `write-tz`, `review-tz`, `tz-reviewer`: opus · high. `init-project`, `workflow-guide`: sonnet · low. Building this change on `budget: pro`: sonnet for scripts and skill files; gate-4 review: 4 lenses (L).

## Log
- 2026-10-21 — plan created (draft). Waits for gate 2 (spec) and gate 3.
- 2026-10-22 — rebuilt for the reviewed spec (20 ACs): ADR-0042/0043, `--for-approval`, client TZ, 13 tasks.
- 2026-10-22 — gate 3: plan approved by the user («approved»); D8 (ADR-0042/0043) accepted for proposal.
- 2026-12-24 — T12 done: specs/project-setup.md, specs/tz.md, deltas in gates.md and feature-cycle.md, docs; behaviour checked against the code, gaps listed in the specs. T11 and T13 stay open.

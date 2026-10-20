---
status: approved
change: "002"
spec: changes/002-feature-cycle-skills/spec.md
created: 2026-10-20
---

# 002 — Plan: feature-cycle skills and agents

## Approach
Skills describe the **outcome** each step must leave behind and how it is checked (ADR-0031); the mechanics stay in
the deterministic layer from 001 (`scripts/check.mjs`, hooks). Each skill is a short `SKILL.md` with frontmatter
(model, effort, `disable-model-invocation`, `compensates:`), reading `${user_config.budget}` / `${user_config.explain_language}`
and calling `${CLAUDE_PLUGIN_ROOT}/scripts/…`. Agents are plain `agents/*.md` with restricted tools. Static checks of
every skill and agent run in CI with `node:test`; behaviour is checked once with `claude plugin eval` on deterministic graders.

## Decisions
- D1 — **Plugin renamed to `aw`** (open question 1) → `/aw:spec`, `@agent-aw:code-reviewer`; ADR-0040 (proposed). Hook and state messages are updated to the namespaced names.
- D2 — **`userConfig`** for `budget` (options `pro|max|api`, default `pro`) and `explain_language` (default `ru`) → ADR-0039 (proposed), refines ADR-0025/0037 storage only.
- D3 — **Review lenses as 4 agent files** (`aw:review-ac`, `aw:review-safety`, `aw:review-standards`, `aw:review-tests`) + `aw:spec-reviewer`; `verify` picks 2 merged or 4 by budget/size. One shared output contract (per-AC verdict + findings with file:line, scenario, blocking/optional).
- D4 — **`scripts/note.mjs`** (or `check.mjs note`) writes `source: note` entries, because `.workflow/` is always protected from agent writes.
- D5 — **Shared report format** in `templates/report.md` (per-AC table + "Not done" / "Unsure about"), used by `implement` and `verify`; headings localized by `explain_language`.
- D6 — **Static skill/agent tests** parse frontmatter of `skills/*/SKILL.md` and `agents/*.md` (reuse `util.parseFrontmatter`, extended for lists).
- D7 — Subagents can nest up to 3 levels (correction to the topic-3 discussion): `implementer` and reviewers get explicit `tools` without `Agent`.

## Contracts
- Skill names (invocation `/aw:<name>`): `spec`, `plan`, `implement`, `verify`, `archive`, `start`, `stop`, `note`.
- Skill frontmatter keys used: `name`, `description`, `argument-hint`, `disable-model-invocation`, `model`, `effort`, `allowed-tools`, plus our `compensates:` line.
- Agent frontmatter keys used: `name`, `description`, `tools`, `model`, `effort`, `maxTurns`.
- Review output (every lens): `## Verdict per AC` table `AC | ✅/❌/⛔ | reason`, then `## Findings` list items `- [blocking|optional] file:line — scenario`.
- `check.mjs note "<text>" [--dir]` → appends `{source:"note", rule:"note", detail}`.

## Files
Create: `skills/{spec,plan,implement,verify,archive,start,stop,note}/SKILL.md`, `agents/{spec-reviewer,review-ac,review-safety,review-standards,review-tests,implementer}.md`, `templates/report.md`, `specs/feature-cycle.md`, `evals/skills/static.test.mjs`, `evals/{spec,plan,note}-*/` (plugin eval cases), `docs/adr/0039-user-config.md`, `docs/adr/0040-plugin-name-aw.md`.
Modify: `.claude-plugin/plugin.json` + `marketplace.json` (name `aw`, `userConfig`), `scripts/check.mjs` (note), `scripts/lib/gates.mjs` + `state.mjs` (namespaced command names), `package.json` (test glob), README, GUIDE.ru, PLUGIN, ROADMAP.

## Tasks
- [x] T1 — ADR-0039 (userConfig) + ADR-0040 (name `aw`); rename plugin + marketplace; add `userConfig` · AC: 002-AC14 · files: .claude-plugin/*.json, docs/adr/0039-user-config.md, docs/adr/0040-plugin-name-aw.md
- [x] T2 — Static tests for skills and agents (frontmatter, model/effort table, compensates, disable-model-invocation, reviewer tools, implementer without Agent, command names in hook messages exist) · AC: 002-AC12, 002-AC13, 002-AC15 · files: evals/skills/static.test.mjs, package.json
- [x] T3 — `check.mjs note` + namespaced command names in gates/state messages · AC: 002-AC11, 002-AC15 · files: scripts/check.mjs, scripts/lib/gates.mjs, scripts/lib/state.mjs, evals/hooks/*.test.mjs
- [x] T4 — Agents: spec-reviewer, 4 review lenses, implementer · AC: 002-AC2, 002-AC6, 002-AC8, 002-AC13 · files: agents/*.md
- [x] T5 — `templates/report.md` + skill `spec` · AC: 002-AC1, 002-AC2 · files: skills/spec/SKILL.md, templates/report.md
- [x] T6 — Skill `plan` · AC: 002-AC3 · files: skills/plan/SKILL.md
- [x] T7 — Skill `implement` · AC: 002-AC4, 002-AC5, 002-AC6 · files: skills/implement/SKILL.md
- [x] T8 — Skill `verify` (evidence, screenshots, review pipeline by budget) · AC: 002-AC7, 002-AC8 · files: skills/verify/SKILL.md
- [x] T9 — Skills `archive`, `start`, `stop`, `note` · AC: 002-AC9, 002-AC10, 002-AC11 · files: skills/{archive,start,stop,note}/SKILL.md
- [x] T10 — Plugin eval cases for `spec`, `plan`, `note` (deterministic graders, fixtures) and one run `--runs 3 --ablation none` · AC: 002-AC16 · files: evals/spec-*/, evals/plan-*/, evals/note-*/
- [ ] T11 — Live walk in a sandbox project: spec → plan → implement one task → verify → archive with the user's approvals; `specs/feature-cycle.md`; docs (README, GUIDE.ru, PLUGIN, ROADMAP) · AC: 002-AC1, 002-AC3, 002-AC5, 002-AC7, 002-AC9, 002-AC10 · files: specs/feature-cycle.md, README.md, docs/GUIDE.ru.md, docs/PLUGIN.md, ROADMAP.md
- [ ] T12 — Evidence, per-AC report, gate-4 review, PR · AC: 002-AC1, 002-AC16 · files: changes/002-feature-cycle-skills/evidence.md

## Coverage matrix
| AC | Task | Proven by |
|---|---|---|
| 002-AC1 | T5, T11, T12 | plugin eval `spec-creates-draft` + live walk |
| 002-AC2 | T4, T5 | live walk: reviewer findings shown before the approval request; hook AC18 blocks self-approval |
| 002-AC3 | T6, T11 | plugin eval `plan-passes-analyze` + live walk |
| 002-AC4 | T7 | live walk: `implement` on a draft plan stops with the next step |
| 002-AC5 | T7, T11 | live walk: red + green commits per task, ticks, per-AC report |
| 002-AC6 | T4, T7 | test `[002-AC6] implementer is sonnet without Agent tool` + live walk delegation |
| 002-AC7 | T8, T11 | live walk: evidence.md + screenshot + `check.mjs evidence` |
| 002-AC8 | T4, T8 | live walk: lens count per budget, blocking/optional split |
| 002-AC9 | T9, T11 | live walk: specs/ updated, folder archived, retro shown, branch deleted |
| 002-AC10 | T9, T11 | live walk: start waits for go; stop pushes only after go |
| 002-AC11 | T3, T9 | test `[002-AC11] note writes a source:note entry` + plugin eval `note-logs` |
| 002-AC12 | T2 | test `[002-AC12] every skill and agent declares model, effort, compensates` |
| 002-AC13 | T2, T4 | test `[002-AC13] reviewers are read-only on opus` |
| 002-AC14 | T1 | test `[002-AC14] userConfig declares budget and explain_language` + `npm run validate` |
| 002-AC15 | T2, T3 | test `[002-AC15] every command named by hooks exists as a skill` |
| 002-AC16 | T10 | `claude plugin eval . --runs 3 --ablation none` output in evidence |

## Risks
- `claude plugin eval` may be in early access for this account → fallback: run the same cases manually in the sandbox and record transcripts.
- Live walk needs a logged-in Claude Code CLI (headless OAuth expired in 001) → the walk is done by the user with me guiding, or in this desktop session against the sandbox.
- Skills are prompts: behaviour can drift with models → evals (ADR-0022) and the `compensates:` audit (ADR-0031).

## Model routing (ADR-0024, ADR-0032)
Skills `spec`/`plan` and reviewers: opus · high. `implement`/`implementer`: sonnet · medium. `start`/`stop`/`archive`/`note`: sonnet · low. Building this change on `budget: pro`: sonnet for writing skill files is enough; gate-4 review: 4 lenses (L).

## Log
- 2026-10-20 — plan created (draft). Waits for gate 2 (spec) and gate 3.
- 2026-10-20 — gate 3: plan approved by the user; D1 (`aw`), D2 (`userConfig`) accepted.

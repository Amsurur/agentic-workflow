---
status: review
change: "002"
---

# 002 — Evidence

2026-10-20, branch `work/2026-10-20-002-feature-cycle-skills`.
- `npm test` → **70 / 70** (hooks, scripts, static skill/agent checks; no model calls). `npm run validate` → marketplace ✔, plugin + skills + agents + hooks ✔.
- Plugin evals (fallback runner, strict): [`evidence/evals-2026-10-20.md`](evidence/evals-2026-10-20.md) — spec 3/3, plan 3/3 (regraded transcripts from before the last small skill-text edits), note 3/3 (after a fix; was 2/3).
- Live walk in throwaway repos: [`evidence/walk-2026-10-20.md`](evidence/walk-2026-10-20.md) — full cycle + archive after merge + stop with a remote; it found 5 real defects, all fixed.

## Evidence
| AC | Status | Evidence |
|---|---|---|
| 002-AC1 | ✅ | live check by the user on 2026-10-21 in a real Claude Code session: `/aw:spec 003 …` created the branch and spec.md, asked open questions **one at a time**; plus eval `spec-creates-draft` 3/3 (branch via `git switch -c`, draft, EARS AC with ID and `R:`) |
| 002-AC2 | ✅ | live check by the user on 2026-10-21: `aw:spec-reviewer` ran and its findings were shown before the approval request; after «утверждаю» the spec became `approved` and `/aw:plan 003` was named; plus eval: real reviewer call 3/3 |
| 002-AC3 | ✅ | live check by the user on 2026-10-21: `/aw:plan 003` wrote plan.md, passed `check.mjs analyze`, and turned an architectural decision into a new `docs/adr/` file with `Status: proposed`; plus eval `plan-passes-analyze` 3/3 |
| 002-AC4 | ✅ | walk: `/aw:implement 003` on a draft plan stopped, named `/aw:plan 003` + approval, touched no code |
| 002-AC5 | ✅ | walk: red → green → tick per task, per-AC report in Russian with «Не сделано» / «Не уверен»; the skill now asks for ↔ when a test passes before code (seen on T2) |
| 002-AC6 | ✅ | test `[002-AC6] implementer is sonnet without Agent tool` (no `Task`, no `/model opus`, budget read); walk part 3: with checks failing, `aw:implementer` was called default → default → **`model: opus`**, then the task went to «Не сделано»; delegation in the foreground with own re-check (part 1) |
| 002-AC7 | ⚠️ | walk: checks run, `evidence.md` per AC, `check.mjs evidence` OK. **Not exercised:** screenshots for `verify.method: browser` (no web app in the fixtures) → planned for the 003 sandbox |
| 002-AC8 | ✅ | walk part 1: pro + M → exactly 2 lenses; walk part 3: `size: L` → all 4 lenses in the foreground; findings without file:line dropped, blocking vs optional split, verdict per AC |
| 002-AC9 | ✅ | walk part 2 (run C): specs updated, folder archived, archive branch, retro per rule + auto correction to confirm, merged branch deleted with `-d`; test `[002-AC9] auto corrections and approvals carry the active change…` |
| 002-AC10 | ✅ | walk: `/aw:start` waits for go; `/aw:stop` with a real `origin`: 0 `git push` calls, remote refs unchanged, commit only proposed |
| 002-AC11 | ✅ | tests `[002-AC11]` ×2 (with and without `--dir`, stdin with quotes/`$( )`/flags as text, redaction) + eval `note-logs` 3/3, 0 failed calls |
| 002-AC12 | ✅ | tests `[002-AC12]` ×2 (model/effort/compensates/disable-model-invocation for every skill and agent; only safe git commands pre-approved) |
| 002-AC13 | ✅ | tests `[002-AC13]` ×2 (reviewers Read/Grep/Glob on opus; quoted YAML descriptions) |
| 002-AC14 | ✅ | test `[002-AC14] userConfig declares budget and explain_language` (6 skills read it) + validate |
| 002-AC15 | ✅ | test `[002-AC15]` — every `/aw:` name in hook messages, skills and agents exists as a skill |
| 002-AC16 | ✅ | 3 eval cases with deterministic graders × 3 runs ([evals](evidence/evals-2026-10-20.md)); through the fallback runner because `claude plugin eval` can't sandbox Bash on this machine (plan risk) |

## Checks
- [x] tests — 70 / 70 · [x] validate · [x] analyze 002 — OK
- [x] review (gate 4) — 4 lenses, then one combined re-review: all earlier findings fixed; its 2 new blocking items (branch-deletion pre-approval, broken paths in specs/gates.md) fixed

## Deviations (↔)
- Gate-4 review found and the walks confirmed: `check.mjs note` broken without `--dir`; my first eval report overstated `note` (3/3 → really 2/3); the first runner's checks were looser than the graders; `/model opus` escalation impossible from a skill; implement ignored `budget` (ADR-0032); `git branch *` / `git pull *` too broad; agent YAML descriptions unquoted; `/aw:improve` named but missing. All fixed with red tests first.
- Walks found: implementer and review lenses started in the background; auto corrections logged without `change`; archive skipped the branch cleanup. All fixed.
- Static tests were written in T2 before the skills existed (red), so T5–T9 have no own red commits.
- Changed tests: hook tests now expect `/aw:` names (ADR-0040); `[002-AC6]` and `[002-AC12]` tightened after review.

## Not done
- 002-AC7 (browser screenshots) — needs a web app with a dev server → proven in the 003 sandbox (`web` profile).
- Optional review findings kept for later: eval grader `analyze-ok` reads only the trace in the real runner; `git add/commit *` still pre-approved (a hook on Bash is planned).

## Unsure about
- Whether `${user_config.explain_language}` is substituted when the plugin is loaded with `--plugin-dir` (the walk agent once wrote "Default is ru"); via `/plugin install` Claude Code asks for the values.

## User check for 002-AC1 / 002-AC2 — done 2026-10-21 (both ok)
```bash
cd /tmp && rm -rf aw-spec-try && mkdir aw-spec-try && cd aw-spec-try && git init -q -b main && cp ~/Desktop/Projects/agentic-workflow/templates/workflow.config.json . && sed -i '' 's/"dev"/"main"/' workflow.config.json && git add -A && git commit -qm init
claude --plugin-dir ~/Desktop/Projects/agentic-workflow
```
In the session: `/aw:spec 003 онлайн-запись к мастеру`. Expect: questions **one at a time**; reviewer findings shown; a request to approve.
Reply «утверждаю» → the spec becomes `approved` and the next step `/aw:plan 003` is named.

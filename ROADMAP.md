# Roadmap

## Discussion (explain → discuss → advise → apply)

| # | Topic | Status | What it settles for the template |
|---|---|---|---|
| 1 | Spec-driven: Spec Kit, Kiro, Agent OS vs BMad | ✅ ADR-0001…0005 | flow, gates, artifacts, traceability, plugin layers |
| 2 | Context engineering + ADR | ✅ ADR-0006…0011 | context layers, workflow config, session state, per-AC report, ADR + trap policy, language |
| 3 | Skills / subagents / hooks / MCP / plugins | ✅ ADR-0012…0018, `docs/PLUGIN.md` | mechanism map, branches, gate hooks, reviewers, improvement loop, MCP, onboarding |
| 4 | AI code quality: adversarial review, evals, TDD | ✅ ADR-0019…0023 | test policy, mutation testing, review pipeline, workflow evals, correction capture |
| 5 | Multi-agent orchestration | ✅ ADR-0024…0030 | model routing, budget profile, orchestration rules, background routines, contract-first, token hygiene, PR as explanation |

| — | Check against the Claude Code team's advice (Boris Cherny, official best practices) | ✅ ADR-0031…0037 | outcomes over process, implementation model by budget, blocking review findings, fresh session + /goal, two corrections → /clear, auto mode, Russian PRs |

**Discussion is complete (37 ADRs). Next: build.**

## Open questions parked for later topics
- ~~Final config schema~~ → `schemas/workflow.config.schema.json` (ADR-0038).
- Eval tooling: `claude plugin eval` vs skill-creator evals vs a small runner (when building).

## Build — next
1. ~~Plugin skeleton + gate hooks + deterministic checks~~ → change 001 (v0.1) — **done 2026-10-20**.
1b. Feature-cycle skills + agents + userConfig + plugin evals → change 002 (v0.2) — 15/16 ACs proven; AC7 (browser screenshots) moves to the 003 sandbox.
1c. `/aw:init-project` + `web` profile + `/aw:discover`, `/aw:write-tz`, `/aw:review-tz`, `/aw:workflow-guide` → change 003 (v0.3) — T1–T10 merged in #8, T12 (specs, docs) done. Open:
   - T11 — the full walk 0–8 on a project (step 0 and part of `discover` are done); it also closes 002-AC7, then 002 can be archived;
   - T13 — evidence.md, per-AC report, gate-4 review; then 003 can be archived;
   - ADR-0041, 0042, 0043 are still `proposed` and need the user's decision.
2. Sandbox "barbershop": steps 0–8 end to end.
3. Pilot: one M feature in PropTech OS through the flow.
4. `backend`, `mobile`, `monorepo` profiles.
5. Second real project with `/init-project`.

## Known gaps found while writing the specs (T12)
Details in "Known gaps" of `specs/project-setup.md` and `specs/tz.md`.
- ~~An `[ASSUMPTION]` outside a requirement line doesn't block TZ approval~~ → `fix/tz-assumptions`.
- Re-running `init-project` doesn't fill `commands`, although the script advises it.
- `doctor` uses `cmd.exe` on Windows; CI has no Windows job.
- No command applies a change request to an approved TZ.
- A project gets no ADR template, and the ADR links in its `docs/WORKFLOW.md` lead nowhere.

## Proposals waiting for the user
- Stop hook: keep blocking while `stop_hook_active` (Claude Code itself ends the loop after 8 blocks) instead of passing on the second stop — would change approved 001-AC8. Seen in the 002 live walk: the agent ended once without a "Not done" list after one block.
- Gate writes through the Bash tool (out of scope for 001/002).

## Pilot follow-ups (PropTech OS, not template work)
- Split docs over 15 KB (ApiContracts, KeyScreens, …) by capability (ADR-0006).
- Extract decisions from phase summaries into ADRs; move facts/traps out of the decisions index (ADR-0010).
- Triage Gotchas.md down the machine ladder (ADR-0010).
- Restrict reviewer agents to read-only tools (ADR-0015).
- Run the 6 e2e specs in CI; name new tests with AC IDs (ADR-0019).
- Turn on GitHub auto-delete of merged branches; prune the 24 merged local + merged remote branches — **needs explicit approval** (ADR-0013).
- Switch "one branch per session" to "one branch per feature" in CLAUDE.md (ADR-0013).

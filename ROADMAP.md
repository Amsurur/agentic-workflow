# Roadmap

## Discussion (explain → discuss → advise → apply)

| # | Topic | Status | What it settles for the template |
|---|---|---|---|
| 1 | Spec-driven: Spec Kit, Kiro, Agent OS vs BMad | ✅ ADR-0001…0005 | flow, gates, artifacts, traceability, plugin layers |
| 2 | Context engineering + ADR | ✅ ADR-0006…0011 | context layers, `workflow.config.yaml`, session state, per-AC report, ADR + trap policy, language |
| 3 | Skills / subagents / hooks / MCP / plugins | ✅ ADR-0012…0018, `docs/PLUGIN.md` | mechanism map, branches, gate hooks, reviewers, improvement loop, MCP, onboarding |
| 4 | AI code quality: adversarial review, evals, TDD | ⏳ next | reviewer agents, script vs agent checks, evals for the skills themselves |
| 5 | Multi-agent orchestration | ⏳ | when an implementer / parallel agents pay off, when one agent is enough |

## Open questions parked for later topics
- Which analyze/evidence checks are scripts, which are agent judgement (topic 4).
- Final `workflow.config.yaml` schema (when building).
- How hooks recognise "user corrections" for the log (ADR-0016) — heuristic vs explicit `/note` (topic 4).
- Evals for skills and hooks: what a regression is (topic 4).
- Reviewer prompt + evidence format designed together (topic 4).

## Build (after topic 5)
1. Plugin skeleton + `/init-project` + `web` profile.
2. Sandbox "barbershop": steps 0–8 end to end.
3. Pilot: one M feature in PropTech OS through the flow.
4. `backend`, `mobile`, `monorepo` profiles.
5. Second real project with `/init-project`.

## Pilot follow-ups (PropTech OS, not template work)
- Split docs over 15 KB (ApiContracts, KeyScreens, …) by capability (ADR-0006).
- Extract decisions from phase summaries into ADRs; move facts/traps out of the decisions index (ADR-0010).
- Triage Gotchas.md down the machine ladder (ADR-0010).
- Restrict reviewer agents to read-only tools (ADR-0015).
- Turn on GitHub auto-delete of merged branches; prune the 24 merged local + merged remote branches — **needs explicit approval** (ADR-0013).
- Switch "one branch per session" to "one branch per feature" in CLAUDE.md (ADR-0013).

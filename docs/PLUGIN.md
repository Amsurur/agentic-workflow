# Plugin structure

How the core (ADR-0005) is laid out once it is built. Mechanism choices follow [ADR-0012](adr/0012-mechanism-map.md).
Built so far (001–003): every skill below except `improve` and `explain-change`; every agent; `profiles/web`; plugin name `aw` with `userConfig` (ADR-0039, ADR-0040). From 001: `.claude-plugin/`, `hooks/hooks.json`, `scripts/` (hooks, checks, and since 003 `init.mjs` and `test-filter.mjs`), `schemas/`, `templates/`, `evals/hooks/`. Scripts are Node.js ≥ 20 with no dependencies; the config is `workflow.config.json` (ADR-0038). Everything else below is the build target.

```
agentic-workflow/                      # this repo = plugin + its own marketplace
├── .claude-plugin/
│   ├── plugin.json                    # name, version, description
│   └── marketplace.json               # lets projects add this repo as a marketplace
│
├── skills/                            # user-invoked procedures (judgement)
│   ├── init-project/                  # step 0: layout, CLAUDE.md, workflow.config.json, .mcp.json, settings, GitHub auto-delete
│   ├── discover/                      # step 1: one-question-at-a-time interview + checklist.md
│   ├── write-tz/                      # step 2: TZ.md + features.md from discovery (templates per ui_language)
│   ├── spec/                          # step 3: changes/NNN/spec.md + clarify, creates the work/ branch
│   ├── plan/                          # step 4: plan.md + coverage matrix + proposed ADRs, runs analyze
│   ├── implement/                     # step 5: TDD loop per task, tick tasks, per-AC report
│   ├── verify/                        # step 6: checks, evidence.md, screenshots, review lenses by budget, PR body
│   ├── archive/                       # step 8: apply delta to specs/, move folder, retro, prune branch
│   ├── start/  stop/                  # session bookends
│   ├── improve/                       # ADR-0016: turn the log into proposed ladder fixes (PR)
│   ├── note/                          # ADR-0023: explicit correction → log
│   ├── workflow-guide/                # ADR-0018: interactive onboarding on the current project
│   └── explain-change/                # ADR-0030: Artifact walkthrough of a change (L features / on demand)
│
├── agents/                            # isolated contexts (ADR-0015: reviewers are read-only, strongest model)
│   ├── tz-reviewer.md
│   ├── spec-reviewer.md
│   ├── review-ac.md · review-safety.md · review-standards.md · review-tests.md  # ADR-0021 lenses, read-only, opus
│   └── implementer.md                 # ADR-0026: approved mechanical plans; sonnet; escalate to opus on failure
│
├── hooks/
│   └── hooks.json                     # ADR-0014; commands point at ${CLAUDE_PLUGIN_ROOT}/scripts/*
│
├── scripts/                           # deterministic checks shared by skills and hooks (Node ≥ 20, no deps) — BUILT (001)
│   ├── hook.mjs                       # the one hook entry point: `hook.mjs <Event>` (wired in hooks/hooks.json)
│   ├── check.mjs                      # `check.mjs analyze|evidence NNN [--json]` — gate 3 / gate 4; `check.mjs note` — log a correction; `check.mjs tz|doctor` — gate 1 / project setup
│   ├── init.mjs                       # project skeleton for /aw:init-project; never overwrites
│   ├── test-filter.mjs                # short test output (ADR-0041)
│   ├── adr-index.sh                   # docs/adr/README.md
│   └── lib/
│       ├── gates.mjs                  # PreToolUse + Stop decisions (protected, frozen, source gate, silent stop, approval)
│       ├── state.mjs                  # SessionStart "where we are" block
│       ├── checks.mjs                 # analyze + evidence-check logic
│       ├── prompts.mjs                # user prompts: corrections (ADR-0023), approvals (ADR-0001)
│       ├── artifacts.mjs              # parsers for spec / plan / evidence formats
│       ├── tz.mjs                     # tz/TZ.md + features.md parser and checks
│       ├── config.mjs                 # workflow.config.json loader + checks (ADR-0038)
│       └── util.mjs                   # branch → change, frontmatter, paths, git, event log
│
├── profiles/                          # stack defaults merged into workflow.config.json by /aw:init-project — only web/ is BUILT
│   ├── web/                           # commands, verify: browser, recommended MCP: browser + Figma, lint boundaries, TS code-intelligence plugin, test-output filter (ADR-0029)
│   ├── backend/                       # verify: api, recommended MCP: database (read-only)
│   ├── mobile/                        # verify: simulator, recommended MCP: simulator + Figma
│   └── monorepo/                      # per-package blocks
│
├── templates/                         # files /init-project and the skills copy into projects
│   ├── CLAUDE.md                      # ≤ ~150 lines skeleton (ADR-0006)
│   ├── workflow.config.json
│   ├── PROGRESS.md  discovery.md  TZ.md  features.md  spec.md  plan.md  evidence.md  report.md
│   ├── mcp.json                       # reference only: init.mjs takes the servers from the profile
│   └── settings.json                  # enabledPlugins + extraKnownMarketplaces
│
├── evals/                             # ADR-0022: tests for the workflow itself
│   ├── hooks/                         # unit tests for hooks + scripts — every PR
│   ├── reviewers/                     # seeded-bug suite: good change + injected defects → recall / precision
│   ├── skills/                        # golden examples for discover / write-tz / spec / plan + rubrics
│   └── incidents/                     # cases promoted from .workflow/log.jsonl
└── docs/                              # FLOW.md, PLUGIN.md, ADRs (this design)
```

## Model routing in frontmatter (ADR-0024)

Every skill and agent declares its model, so routing travels with the plugin:

```yaml
---
name: plan
model: opus
effort: high
---
```

The per-user settings are plugin `userConfig` options (ADR-0039): `budget` (`pro | max | api`, default `pro`) and `explain_language` (default `ru`) — asked on enable, changeable in `/config`.

## How a project gets it

```bash
/plugin marketplace add Amsurur/agentic-workflow
/plugin install aw@agentic-workflow
/aw:init-project
```

After `/aw:init-project`, the project's `.claude/settings.json` declares the marketplace and the plugin, so the next
person who opens the project is offered the install automatically (ADR-0018).

## How it updates

A change to this repo (usually a PR from `/improve`, ADR-0016) → version bump in `plugin.json` → `/plugin update`
in each project → `docs/WORKFLOW.md` regenerated.

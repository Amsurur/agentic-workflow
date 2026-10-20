# agentic-workflow

One portable agentic workflow for every project (frontend, backend, mobile, monorepo) on Claude Code:
client idea → TZ → feature spec → plan → autonomous implementation → evidence → archive.

**Status:** v0.2 — deterministic core (001) + feature-cycle commands and agents (002). Next: `init-project`, TZ commands and the `web` profile (003).
Pilot: PropTech OS (frontend).

## Where to start reading
0. **[`docs/GUIDE.ru.md`](docs/GUIDE.ru.md) — памятка на русском: словарь, карта папок, скрипты, что смотреть после перерыва.**
1. [`docs/FLOW.md`](docs/FLOW.md) — the whole flow step by step: input, what the agent does, artifact, gate, how to check.
2. [`docs/adr/README.md`](docs/adr/README.md) — why it is this way.
3. [`docs/PLUGIN.md`](docs/PLUGIN.md) — how the plugin is laid out (build target).
4. [`ROADMAP.md`](ROADMAP.md) — what is decided, what is under discussion, what gets built.

## Three layers (ADR-0005)
| Layer | What | Where it lives |
|---|---|---|
| Core | skills, agents, hooks, commands — stack-agnostic | this repo, installed as a plugin |
| Stack profile | verification commands and method, structure standards | this repo, `profiles/` (later) |
| Project | `CLAUDE.md`, `workflow.config.json`, `tz/`, `specs/`, `changes/`, `docs/adr/` | the project repo, created by `/init-project` |

## Principles
- Every human decision happens before code (gates 1–3); after that the agent is autonomous (ADR-0001).
- The agent never invents business logic: the TZ comes from an interview, inferences are `[ASSUMPTION]` (ADR-0002).
- Truth about the system (`specs/`) is separate from changes (`changes/`) (ADR-0003).
- Every AC has an ID and proof; "done" is computed, not claimed (ADR-0004, ADR-0009).
- Small always-loaded context; knowledge has one home; state lives in files (ADR-0006, ADR-0008).
- A mistake becomes a lint rule, test or hook before it becomes prose (ADR-0010).

## Try it

```bash
# in a project that has workflow.config.json (copy templates/workflow.config.json)
claude --plugin-dir ~/Desktop/Projects/agentic-workflow
# or install it: /plugin marketplace add Amsurur/agentic-workflow  →  /plugin install aw@agentic-workflow
```

Commands: `/aw:spec` → `/aw:plan` → `/aw:implement` → `/aw:verify` → `/aw:archive`, plus `/aw:start`, `/aw:stop`, `/aw:note`
([`specs/feature-cycle.md`](specs/feature-cycle.md)). How the gates behave: [`specs/gates.md`](specs/gates.md).

## Develop
- `npm test` — hook, script and static skill/agent tests (`node:test`, no model calls); CI runs them on Node 20 and 24.
- Plugin evals (cost model usage, run by hand): `claude plugin eval . --runs 3 --ablation none --scaffold`, or `node evals/plugin/fallback-runner.mjs . <case> 3` where the Bash sandbox is unavailable.
- `npm run validate` — `claude plugin validate --strict` for the marketplace and the plugin.
- `node scripts/check.mjs analyze NNN` · `node scripts/check.mjs evidence NNN` (`--json` for skills) — gate 3 / gate 4 structure checks.
- `scripts/adr-index.sh` — regenerates `docs/adr/README.md`.

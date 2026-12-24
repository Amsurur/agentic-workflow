# agentic-workflow

One portable agentic workflow for every project (frontend, backend, mobile, monorepo) on Claude Code:
client idea → TZ → feature spec → plan → autonomous implementation → evidence → archive.

**Status:** v0.3 — deterministic core (001), feature-cycle commands and agents (002), project setup, TZ commands and the `web` profile (003).
Not finished: the full walk on a real project and the final review of 003; `write-tz` and `review-tz` have not been used live yet. Details: [`ROADMAP.md`](ROADMAP.md).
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
| Stack profile | verification commands and method, structure standards | this repo, `profiles/` (only `web` so far) |
| Project | `CLAUDE.md`, `workflow.config.json`, `tz/`, `specs/`, `changes/`, `docs/adr/` | the project repo, created by `/aw:init-project` |

## Principles
- Every human decision happens before code (gates 1–3); after that the agent is autonomous (ADR-0001).
- The agent never invents business logic: the TZ comes from an interview, inferences are `[ASSUMPTION]` (ADR-0002).
- Truth about the system (`specs/`) is separate from changes (`changes/`) (ADR-0003).
- Every AC has an ID and proof; "done" is computed, not claimed (ADR-0004, ADR-0009).
- Small always-loaded context; knowledge has one home; state lives in files (ADR-0006, ADR-0008).
- A mistake becomes a lint rule, test or hook before it becomes prose (ADR-0010).

## Install
Needs Claude Code and Node 20 or newer. In Claude Code:

```
/plugin marketplace add Amsurur/agentic-workflow
/plugin install aw@agentic-workflow
```

Two settings: `budget` (`pro` by default, `max`, `api`) — how big the reviews are; `explain_language` (`ru` by default) — the language of reports and PR texts.
A project set up with `/aw:init-project` offers the plugin to everyone who opens it.

To try a local copy without installing: `claude --plugin-dir <path to this repo>`.

## Quick start
1. Open the project folder, new or existing, and run `/aw:init-project`. Only the `web` type exists so far.
2. Get to an approved TZ: `/aw:discover` → `/aw:write-tz` → `/aw:review-tz`. A client's ready TZ goes the same way, starting from its copy in `tz/inputs/`.
3. Build a feature: `/aw:spec 001 "what it does"` → `/aw:plan 001` → `/aw:implement 001` (in a fresh session) → `/aw:verify 001` → `/aw:archive 001`.

You approve the TZ, the spec and the plan; code starts only after that. Lost? `/aw:workflow-guide` names the next command.

## Commands
| Command | What it does |
|---|---|
| `/aw:init-project` | sets up the project: config, `CLAUDE.md`, folders; never overwrites |
| `/aw:discover` | interviews you about the idea → `tz/discovery.md` |
| `/aw:write-tz` | builds `tz/TZ.md` and `tz/features.md`, marks guesses `[ASSUMPTION]` |
| `/aw:review-tz` | fresh review of the TZ, then asks for your approval (gate 1) |
| `/aw:spec NNN "…"` | feature spec with ACs, review, your approval (gate 2) |
| `/aw:plan NNN` | tasks and AC coverage, your approval (gate 3) |
| `/aw:implement NNN` | task by task: failing test → code → commit |
| `/aw:verify NNN` | proof for every AC, review, PR draft (gate 4) |
| `/aw:archive NNN` | updates `specs/`, moves the change to the archive |
| `/aw:start` · `/aw:stop` | begin and end a working session |
| `/aw:note "…"` | records a correction in the workflow log |
| `/aw:workflow-guide` | shows what is in progress and the next command |

How they behave: [`specs/project-setup.md`](specs/project-setup.md), [`specs/tz.md`](specs/tz.md), [`specs/feature-cycle.md`](specs/feature-cycle.md), gates — [`specs/gates.md`](specs/gates.md).

## Develop
- `npm test` — hook, script and static skill/agent tests (`node:test`, no model calls); CI runs them on Node 20 and 24.
- Plugin evals (cost model usage, run by hand): `claude plugin eval . --runs 3 --ablation none --scaffold`, or `node evals/plugin/fallback-runner.mjs . <case> 3` where the Bash sandbox is unavailable.
- `npm run validate` — `claude plugin validate --strict` for the marketplace and the plugin.
- `node scripts/check.mjs analyze NNN` · `node scripts/check.mjs evidence NNN` (`--json` for skills) — gate 3 / gate 4 structure checks.
- `node scripts/check.mjs tz [--for-approval]` · `node scripts/check.mjs doctor` — TZ structure · project setup and its commands.
- `scripts/adr-index.sh` — regenerates `docs/adr/README.md`.

# agentic-workflow

One portable agentic workflow for every project (frontend, backend, mobile, monorepo) on Claude Code:
client idea → TZ → feature spec → plan → autonomous implementation → evidence → archive.

**Status:** design. Decisions are made topic by topic (see `ROADMAP.md`) and recorded in `docs/adr/`.
Pilot: PropTech OS (frontend). No plugin code yet.

## Where to start reading
1. [`docs/FLOW.md`](docs/FLOW.md) — the whole flow step by step: input, what the agent does, artifact, gate, how to check.
2. [`docs/adr/README.md`](docs/adr/README.md) — why it is this way.
3. [`docs/PLUGIN.md`](docs/PLUGIN.md) — how the plugin is laid out (build target).
4. [`ROADMAP.md`](ROADMAP.md) — what is decided, what is under discussion, what gets built.

## Three layers (ADR-0005)
| Layer | What | Where it lives |
|---|---|---|
| Core | skills, agents, hooks, commands — stack-agnostic | this repo, installed as a plugin |
| Stack profile | verification commands and method, structure standards | this repo, `profiles/` (later) |
| Project | `CLAUDE.md`, `workflow.config.yaml`, `tz/`, `specs/`, `changes/`, `docs/adr/` | the project repo, created by `/init-project` |

## Principles
- Every human decision happens before code (gates 1–3); after that the agent is autonomous (ADR-0001).
- The agent never invents business logic: the TZ comes from an interview, inferences are `[ASSUMPTION]` (ADR-0002).
- Truth about the system (`specs/`) is separate from changes (`changes/`) (ADR-0003).
- Every AC has an ID and proof; "done" is computed, not claimed (ADR-0004, ADR-0009).
- Small always-loaded context; knowledge has one home; state lives in files (ADR-0006, ADR-0008).
- A mistake becomes a lint rule, test or hook before it becomes prose (ADR-0010).

## Scripts
- `scripts/adr-index.sh` — regenerates `docs/adr/README.md`.

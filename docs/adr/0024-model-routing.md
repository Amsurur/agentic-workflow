# ADR-0024: Models are routed per flow step via skill/agent frontmatter; Sonnet is the session default; failures escalate

- **Status:** accepted
- **Date:** 2026-10-17

## Context
The user is on a Pro plan (tight limits) and wants features to land "one-shot". Claude Code lets every skill and
subagent set `model:` and `effort:` in frontmatter; on Pro the session default now resolves to Opus, so without
configuration even mechanical implementation burns Opus usage. `opusplan` (Opus to plan, Sonnet to execute) is the
built-in version of the same idea.

## Decision
One-shot quality comes from spending the strongest model on **text** (TZ, spec, plan, review) and letting a cheaper
model execute an approved contract.

| Flow step | model | effort |
|---|---|---|
| Session default (project `settings.json`) | sonnet | medium |
| `/discover`, `/write-tz` | opus | high |
| `/spec`, `/plan` | opus | high (`xhigh` + `ultrathink` for L) |
| reviewer agents / review lenses | opus | high |
| review verification pass | sonnet | medium |
| `/implement`, `implementer` | sonnet | medium |
| code search / Explore | haiku | low |
| `/start`, `/stop`, `/archive`, `/workflow-guide` | sonnet | low |
| hooks, analyze, evidence | scripts — no model | — |

**Escalation:** if `implementer` reports `BLOCKED`, or a task fails its checks twice, only that task is retried on opus.

## Alternatives considered
- **Opus everywhere** — burns Pro limits on mechanical work without better results on an approved plan.
- **`opusplan` session-wide** — tied to plan mode; our steps are skills, so per-skill frontmatter is more precise.

## Consequences
- Routing is measurable with `/usage` attribution (skills/subagents share) and tuned through ADR-0016.
- Aliases (`opus`, `sonnet`, `haiku`) are used, not pinned versions, so new models arrive automatically.

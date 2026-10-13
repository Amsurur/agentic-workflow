# ADR-0016: The workflow improves itself through a logged, human-approved loop — never by silent self-modification

- **Status:** accepted
- **Date:** 2026-10-13

## Context
The user wants agents, hooks and skills to get better over time and across projects. An agent that rewrites its own
rules without approval drifts into behaviour nobody understands.

## Decision
```
1. COLLECT (automatic)  hooks append to .workflow/log.jsonl: every block, reviewer finding, ❌/⚠️ report row,
                        and every user correction the agent recognises ("no, not like that")
2. RETRO (per feature)  /archive groups the events: what repeated, which step let the mistake through
3. PROPOSE (/improve)   every N features: a change down the ladder (ADR-0010) — lint rule, test, hook, or skill edit —
                        opened as a PR to the agentic-workflow repo (or to the project, if project-specific)
4. APPROVE              the user reviews the PR; evals (topic 4) must not regress
5. PROPAGATE            /plugin update brings it to every project
```
`.workflow/log.jsonl` is committed (it is the project's learning history), with no secrets or personal data.

## Alternatives considered
- **Agent edits its own skills directly** — unreviewed drift.
- **No loop, improve by memory** — the same mistakes repeat across projects.

## Consequences
- A fix found on one project protects all projects.
- Needs evals so an "improvement" can be shown not to break what worked (topic 4).

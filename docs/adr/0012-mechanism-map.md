# ADR-0012: Each part of the flow is implemented by the cheapest mechanism that guarantees it

- **Status:** accepted
- **Date:** 2026-10-13

## Context
Claude Code offers skills, subagents, hooks, permissions, MCP and plugins. In the pilot, gates live only in prose
("wait for go"), reviewer agents can write files, and skills are prose with no scripts — the mechanical parts are
done by model judgement, which is slow and sometimes skipped.

## Decision
Choose the mechanism with this tree:

```
Must it happen ALWAYS, without exception?
├─ yes → static (a path, a command)?                 → permissions deny
│        needs logic (plan status, branch, evidence)? → hook (+ script)
│        about code structure?                        → lint rule
└─ no, needs judgement →
      needs a clean / isolated context or another model? → subagent
      needs a live external system?                      → CLI if one exists, else MCP
      otherwise                                          → skill
Needed in more than one project? → ship it in the plugin
```

Principles:
- A prompt is advice; a hook is a law. Gates are enforced by hooks, not by skill text.
- Gate-relevant skills are invoked explicitly by the human (`/spec`, `/plan`, …), never left to auto-triggering.
- Anything mechanical (ID matching, coverage matrix, evidence completeness, ADR index, file counts) is a **script**
  in the plugin, called by both skills and hooks. The model judges meaning; scripts check structure.

Mapping for this template:

| Need | Mechanism |
|---|---|
| `/init-project`, `/discover`, `/write-tz`, `/spec`, `/plan`, `/implement`, `/verify`, `/archive`, `/start`, `/stop`, `/improve`, `/workflow-guide` | skills (user-invoked) |
| tz-reviewer, spec-reviewer, code-reviewer | subagents, read-only (ADR-0015) |
| implementer | subagent (rule: topic 5) |
| analyze, evidence check, ADR index, state summary | scripts in `scripts/` |
| gates, protected TZ, silent-stop guard, session state | hooks (ADR-0014) |
| protected paths | permissions deny + hook |
| browser / Figma / DB / simulator | MCP, chosen per project (ADR-0017) |
| PRs, CI, repo settings | `gh` CLI |
| distribution | plugin + marketplace (ADR-0005, ADR-0018) |

## Alternatives considered
- **Everything as skills (pilot)** — gates depend on the model remembering them.
- **Everything as hooks** — hooks cannot judge meaning; they check structure only.

## Consequences
- Every new rule is first asked "which rung / which mechanism?" before it is written.
- The plugin ships a `scripts/` folder that both skills and hooks share.

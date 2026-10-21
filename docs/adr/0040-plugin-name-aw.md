# ADR-0040: The plugin is named `aw`, so commands read /aw:spec, /aw:plan …

- **Status:** accepted
- **Date:** 2026-10-20

## Context
Claude Code namespaces plugin skills and agents with the plugin name: `/agentic-workflow:spec 003` is long to type
many times a day.

## Decision
- Plugin `name: "aw"` (display name "Agentic Workflow"); the marketplace and the repository keep the name `agentic-workflow`.
- Install: `/plugin marketplace add Amsurur/agentic-workflow` → `/plugin install aw@agentic-workflow`.
- Commands: `/aw:spec`, `/aw:plan`, `/aw:implement`, `/aw:verify`, `/aw:archive`, `/aw:start`, `/aw:stop`, `/aw:note`; agents `aw:<name>`.
- Hook messages and the session state name commands in this namespaced form (002-AC15).

## Alternatives considered
- **Keep `agentic-workflow`** — clearer, but long on every command.
- **Project-local skills without a plugin prefix** — loses plugin distribution (ADR-0005).

## Consequences
- Projects that enabled `agentic-workflow@agentic-workflow` must enable `aw@agentic-workflow` instead (none yet besides test sandboxes).

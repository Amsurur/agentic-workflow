# ADR-0039: The budget profile and the explanation language are plugin userConfig options

- **Status:** accepted
- **Date:** 2026-10-20

## Context
ADR-0025 and ADR-0037 put `budget` and `explain_language` in a hand-made file `~/.claude/agentic-workflow.yaml`.
Claude Code plugins have a built-in `userConfig`: Claude Code asks for the values when the plugin is enabled, stores
them per user, and substitutes `${user_config.KEY}` into skill and agent content.

## Decision
Refines the storage in ADR-0025 and ADR-0037 (their meaning stays):
- `budget` — string, options `pro | max | api`, default `pro`;
- `explain_language` — string, default `ru`;
- declared in `.claude-plugin/plugin.json` → `userConfig`; skills read `${user_config.budget}` and `${user_config.explain_language}`.

## Alternatives considered
- **Own YAML file** — needs a parser and docs; the user edits it by hand.

## Consequences
- The values appear in `/config` and can be changed there.

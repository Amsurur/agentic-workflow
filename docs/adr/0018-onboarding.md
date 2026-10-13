# ADR-0018: Any developer who opens a project gets the plugin offered automatically and an interactive guide to the flow

- **Status:** accepted
- **Date:** 2026-10-13

## Context
Other developers (e.g. a backend developer) will open these projects. They must get the same flow without manual
setup, and must understand how to work in it.

## Decision
1. The project's `.claude/settings.json` declares `extraKnownMarketplaces` (this repo) and `enabledPlugins`;
   Claude Code offers to install the plugin when the project is opened. `/init-project` writes these.
2. The SessionStart hook, on the first run in a project on a machine (a git-ignored local marker is absent), prints:
   "This project uses agentic-workflow. Run `/workflow-guide`."
3. `/workflow-guide` is an interactive skill: it explains the flow **on this project** — features in progress, the step
   each is at, what this person should do next — answers questions and opens the real files. Not a wall of text.
4. `docs/WORKFLOW.md` in the project is generated from the plugin's FLOW.md so the flow can be read without Claude.

## Alternatives considered
- **README instructions only** — people skip them; nothing ties them to the project's current state.

## Consequences
- `/init-project` and `/plugin update` regenerate `docs/WORKFLOW.md`.

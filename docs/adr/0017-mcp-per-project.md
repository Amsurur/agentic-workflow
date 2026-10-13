# ADR-0017: MCP servers are chosen per project; the plugin ships none; database access is read-only and never production

- **Status:** accepted
- **Date:** 2026-10-13

## Context
The user often uses Figma and databases, rarely the iOS simulator; what's needed is known only per project.
MCP servers need credentials and project-specific settings, and their tool definitions cost context.

## Decision
- The plugin bundles **no** MCP servers.
- Stack profiles **recommend**: web → browser + Figma; mobile → simulator + Figma; backend → database.
- `/init-project` asks which to enable and writes the project's `.mcp.json` (credentials via env vars, never committed).
- Prefer a CLI when one exists (`gh`, `psql`) over an MCP server.
- **Database MCP:** a read-only database user, never a production database. Written into the project's CLAUDE.md
  hard rules and checked by `/workflow-check` where possible.

## Alternatives considered
- **Plugin bundles all MCP servers** — unused tools cost context; credentials don't belong in a shared plugin.

## Consequences
- Each project's `.mcp.json` is reviewed at gate 1 time (setup), like any other config.

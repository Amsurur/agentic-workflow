# ADR-0007: workflow.config.yaml is the single interface between the stack-agnostic core and a project

- **Status:** accepted
- **Date:** 2026-10-10

## Context
Core hooks and skills must run typecheck/lint/test/verification on any stack (npm, dotnet, gradle, xcodebuild,
monorepo packages) without knowing the stack.

## Decision
Every project has `workflow.config.yaml` at its root. Core hooks and skills read commands, paths and the
verification method only from it. Draft schema:

```yaml
project:  { name: barbershop, type: web, ui_language: ru }   # type: web | backend | mobile | monorepo
commands:
  typecheck: npm run typecheck
  lint:      npm run lint
  test:      npm run test
  test_one:  npx vitest run {file}
  build:     npm run build
verify:   { method: browser, dev_server: npm run dev, url: http://localhost:5173 }  # browser | api | simulator
paths:
  source:    [src/]
  protected: [".env*", dist/, node_modules/]
  generated: []
quality:                                  # ADR-0019, ADR-0020
  e2e:      { command: npm run e2e, critical: [sign-in, payment] }
  mutation: { tool: stryker, paths: [src/lib/payments/], threshold: 70 }
packages: []   # monorepo: per-package { path, commands, verify }
```

Stack profiles provide defaults; `/init-project` writes the file; `/workflow-check` runs every command once to prove it works.

## Alternatives considered
- **Commands in CLAUDE.md prose** — hooks cannot read prose reliably.
- **Per-stack hook scripts** — duplicates the core per stack.

## Consequences
- The schema is versioned; the plugin validates it at session start.
- Final schema is settled when the plugin is built (topic 3).

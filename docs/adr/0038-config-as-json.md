# ADR-0038: The project config is workflow.config.json, validated by a JSON Schema

- **Status:** accepted
- **Date:** 2026-10-18

## Context
ADR-0007 made a YAML file the single interface between the core and a project. Change 001 implements the core in
Node.js with zero dependencies (decision D1); neither Node nor Python's standard library parses YAML, and hooks
must not depend on installed packages.

## Decision
Supersedes the **file format** of ADR-0007 only; its role and keys stay:
- the file is `workflow.config.json` at the project root;
- it is validated against `schemas/workflow.config.schema.json` (the `$schema` key gives editors autocomplete);
- the template is `templates/workflow.config.json`.

## Alternatives considered
- **YAML + a bundled parser** — a dependency in every hook, or a hand-written partial parser.
- **TOML** — Python 3.11 reads it, Node doesn't.

## Consequences
- No comments in the config; explanations live in the schema `description`s and in docs.
- ADR-0007's examples read as YAML-for-illustration; the JSON keys are the same.

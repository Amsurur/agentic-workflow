# ADR-0003: specs/ (truth about the system) + changes/ (feature deltas), modelled on OpenSpec, without its CLI

- **Status:** accepted
- **Date:** 2026-10-02

## Context
Spec Kit, Kiro, Agent OS and BMad story files describe a *change*, not the *system*: after implementation the spec
goes stale (drift). In the pilot, living docs are updated by hand (the sealed-screens story lists 7 docs to edit).
OpenSpec solves this by separating current truth from deltas.

## Decision
- `specs/<capability>.md` — how the system works now, by capability.
- `changes/NNN-slug/` — one folder per feature in progress: `spec.md` (with an ADDED/MODIFIED/REMOVED delta section),
  `plan.md`, `evidence.md`.
- `/archive NNN` applies the delta to `specs/` and moves the folder to `changes/archive/`.
- We implement the model with our own skills; we do not install the OpenSpec CLI.

## Alternatives considered
- **OpenSpec CLI** — a second command set next to our skills; two processes in one project.
- **Stories only (as in the pilot)** — no mechanical update of the system truth.

## Consequences
- `/archive` is the mandatory last step of a feature.
- PropTech is not migrated: its system truth is the client TZ + docs/*. The model is for new projects.
- The original OpenSpec can be tried on the sandbox for comparison.

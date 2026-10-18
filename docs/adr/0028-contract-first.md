# ADR-0028: Frontend + backend work is contract-first; monorepo by default when the same person owns both

- **Status:** accepted
- **Date:** 2026-10-17

## Context
Future projects will include both: some where the user builds frontend and backend, some (like PropTech) where
another developer owns the backend. In the pilot, contract negotiation happens by hand in `docs/backend-requests/`
and `docs/backend-responses/`.

## Decision
- **Same owner → monorepo by default:** one TZ, one `specs/`, contracts in-repo, one change folder can change both sides atomically.
- **Contract** (`contracts/`: OpenAPI fragment or shared types) is part of the plan and **frozen at gate 3**.
  Types and mocks (e.g. MSW) are generated from it, so the frontend doesn't wait for the backend.
- **Task order:** backend + contract first; frontend in parallel against mocks. Contract tests on both sides.
- **Different owners → separate repos:** the same feature ID on both sides; a formal request/response artifact
  (the pilot's backend-requests/-responses, standardised) and contract approval before any code on either side.

## Alternatives considered
- **Frontend guesses the API, fixes later** — the pilot's history of backend surprises (silent fallbacks, unknown enum values).
- **Separate repos even for one owner** — non-atomic changes, two TZs to keep in sync.

## Consequences
- The `monorepo` profile carries per-package commands and a contract-test step in `/verify`.

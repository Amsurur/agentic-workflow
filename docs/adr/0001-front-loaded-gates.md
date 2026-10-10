# ADR-0001: All human decisions happen before code (gates 1–3); after that the agent works autonomously

- **Status:** accepted
- **Date:** 2026-10-02

## Context
The main problems in the pilot (PropTech OS): the agent builds the right thing badly, and says "done" when it isn't.
A mistake caught in the text of a TZ, spec or plan costs one edit; the same mistake after code costs a rewrite.
The user wants to approve early and afterwards only say "approve".

## Decision
The flow has 4 gates: (1) product TZ, (2) feature spec, (3) feature plan, (4) evidence + review.
Gates 1–3 are human gates, before any code. Each gate = review by a fresh-context agent → fixes →
`status: approved` in frontmatter → commit. After gate 3 the agent implements autonomously against the committed
contract. Gate 4 is automated (hooks + reviewer); the human looks at the result.

## Alternatives considered
- **Spec Kit as-is** — same ideas (clarify, analyze), but its own command set and no Must NOT / Evidence / S-M-L sizing.
- **BMad as-is** — personas and rituals are heavy; we keep the story as a context container, not the roles.
- **Approval in chat only** — disappears with the session; approval must live in git.

## Consequences
- Every artifact has a frontmatter `status:` that only changes through a gate.
- A hook must prevent writing code without an approved plan (topic 3).
- Starting an M/L feature is slower; S-size work skips the gates.

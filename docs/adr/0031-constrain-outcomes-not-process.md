# ADR-0031: Constrain outcomes, not process — every skill names the model weakness it compensates, and evals decide when it can go

- **Status:** accepted
- **Date:** 2026-10-18

## Context
Boris Cherny (creator of Claude Code) advises against boxing the model into rigid workflows: give it tools and a goal;
scaffolding often adds 10–20 % but the next model tends to wipe out that gain. This is a real risk for a template with
30+ ADRs. Not all of our rules are scaffolding, though: some encode *human* decisions and *proof*, which stay
necessary however strong the model gets.

## Decision
Two kinds of rules, treated differently:

| Kind | Examples | Lifespan |
|---|---|---|
| **Outcome constraints** — what must be true | gates and approvals, ACs with IDs, Must NOT, evidence, ADRs, protected paths, contracts | permanent: business decisions stay human, proof stays needed |
| **Process scaffolding** — how the model should work | step-by-step procedure text in skills, prescribed decomposition, "read X before Y" instructions, extra review passes | temporary: compensates a model weakness |

Rules:
1. Every skill and agent file starts with a `compensates:` line naming the weakness its procedure text addresses
   (e.g. "invents business rules when the TZ is silent"). Outcome constraints need none.
2. When a new model is adopted, the evals (ADR-0022) run once **with** and once **without** each skill's procedure
   text. Procedure that no longer changes the pass rate is deleted.
3. New rules default to outcome constraints; process text is added only after an incident shows it is needed (ADR-0016).

## Alternatives considered
- **Keep all scaffolding** — the flow grows heavier while models need it less.
- **Drop the structure and just give goals** — loses the human decisions and proof the user values most.

## Consequences
- Skills stay short; most of their weight is the outcome they must produce and how it is checked.

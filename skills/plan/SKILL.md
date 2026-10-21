---
name: plan
description: Write changes/NNN-*/plan.md for an approved spec — approach, decisions (new ADRs as proposed), tasks with ACs and files, coverage matrix — make `check.mjs analyze` pass, then ask the user to approve (gate 3, the last human gate before code).
argument-hint: NNN
disable-model-invocation: true
model: opus
effort: high
compensates: unplanned implementation makes architectural choices silently and leaves ACs without a test
allowed-tools:
  - Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/check.mjs *)
  - Bash(git add *)
  - Bash(git commit *)
---

Feature `$0`.

## Before you start
`changes/$0-*/spec.md` must be approved. If it isn't, stop and say: finish `/aw:spec $0` and get the user's approval.
Read the spec, `specs/`, `docs/adr/README.md`, the project's `CLAUDE.md` and the code the feature touches.

For an L feature (`size: L` in the spec), think it through at full depth (ultrathink) before deciding (ADR-0024).

## Result this command must leave
`changes/$0-*/plan.md`, `status: draft`, from `${CLAUDE_PLUGIN_ROOT}/templates/plan.md`, in English:
- **Approach** (3–5 sentences) and **Decisions** — each with its why. A decision that is hard to reverse, shapes structure, or picks between real alternatives becomes `docs/adr/NNNN-<slug>.md` with `Status: proposed` (template `docs/adr/0000-template.md`; run `scripts/adr-index.sh` if the project has it).
- **Contracts** — API, types, events the code will rely on.
- **Tasks**, one line each: `- [ ] Tn — <what> · AC: $0-AC1, $0-AC2 · files: <paths>`. Small tasks; every task names the ACs it closes and the files it touches.
- **Coverage matrix** under `## Coverage matrix`: `| AC | Task | Proven by |` — every AC; "Proven by" names the test `[$0-ACn] …` (or the browser walk / API scenario for what a test can't show).
- **Risks**.

`node ${CLAUDE_PLUGIN_ROOT}/scripts/check.mjs analyze $0` prints OK — fix the plan until it does.

Then a short summary for the user in `${user_config.explain_language}`: the decisions (and proposed ADRs) in plain words, the task list, and how each AC will be proven. Ask the user to approve («утверждаю»).

## After the user approves
Set `status: approved` in plan.md (and `Status: accepted` in the proposed ADRs), commit `plan($0): approve`, and tell the user the next step: start a **fresh session** and run `/aw:implement $0` (ADR-0034).

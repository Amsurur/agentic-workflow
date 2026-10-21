---
name: implement
description: Implement an approved plan task by task — red test commit, code, green commit, tick — delegating mechanical tasks to the aw:implementer agent and re-checking its work, then end with the per-AC report. Run it in a fresh session after gate 3.
argument-hint: NNN [T3 T4 …]
disable-model-invocation: true
model: sonnet
effort: medium
compensates: agents stop when work looks done and narrate success from memory; tasks and proof must come from the files
allowed-tools:
  - Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/check.mjs *)
  - Bash(git add *)
  - Bash(git commit *)
  - Bash(git status *)
  - Bash(git log *)
  - Bash(git diff *)
---

Feature `$0`. Tasks: the ones listed after the number, otherwise every unticked task in order.

## Before you start
- `changes/$0-*/plan.md` must be `approved`. If it isn't, stop and name the next step (`/aw:plan $0` and the user's approval). Don't touch code.
- You must be on the feature's `work/…-$0-…` branch.
- Set a goal for the session: all tasks in `plan.md` ticked and `node ${CLAUDE_PLUGIN_ROOT}/scripts/check.mjs evidence $0` passing — or every gap listed under "Not done" (ADR-0034).

## For each task
1. Test first: write the test for the task's ACs, named `[$0-ACn] …`, run it, see it fail, commit `test($0): Tn red — [$0-ACn]`.
2. Code until the test and the checks in `workflow.config.json` (`commands.test`, `commands.typecheck`, `commands.lint` …) pass; commit `feat($0): Tn <what>`.
3. Tick the task in `plan.md` — only when its test **and** every check passed; a task that still fails a check stays unticked and goes to "Not done".

**Delegate** a task to the `aw:implementer` agent when it is mechanical (the plan fully decides it). Brief = `$0` + the task IDs — nothing else; the agent reads the files. Run it in the **foreground** and wait for its result — never in the background: the report needs its outcome. After it returns, **re-run the tests and checks yourself** and read its diff; never relay its claims.

**Model by budget** (`${user_config.budget}`, ADR-0032): on `max` or `api`, give every task to `aw:implementer` with the Agent call's model override `model: opus`. On `pro`, write the code yourself (sonnet) or delegate with the default.
**Escalation** (ADR-0024): if a task reports BLOCKED or fails its checks twice, call `aw:implementer` again for that task with the model override `model: opus`. If it still fails, stop and list it under "Not done".

If a test from a red commit must change later, or a new test passes before any code (an earlier task already covered it), keep going but record it for the report as `↔ … [$0-ACn]: why`.

Never push, merge, rebase, `reset --hard`, `commit --amend` or `git add -f`, and never write `.workflow/` — the user does pushes after `/aw:verify`.

After two failed corrections from the user on the same thing: suggest `/aw:note`, `/clear`, and restarting from the plan with a sharper prompt (ADR-0035).

## End with the report
Write it in `${user_config.explain_language}`, using `${CLAUDE_PLUGIN_ROOT}/templates/report.md`, built from `plan.md` and the test results — not from memory:
every AC (✅ / ⚠️ / ❌), every deviating task (↔), then **Not done** and **Unsure about** (say "nothing" if empty, never omit).
The Stop hook will not let you end silently while tasks are open. Next step for the user: `/aw:verify $0`.

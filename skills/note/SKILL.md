---
name: note
description: Record a correction or lesson in the workflow log (source "note") so the retro and /aw:improve can turn it into a lint rule, test, hook or note. Use when the user says something went wrong or should be remembered.
argument-hint: "what was wrong"
model: sonnet
effort: low
compensates: corrections said in chat are forgotten by the next session
allowed-tools:
  - Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/check.mjs note *)
---

Run `node ${CLAUDE_PLUGIN_ROOT}/scripts/check.mjs note "$ARGUMENTS"` and repeat back in one line what was recorded.
The log lives in `.workflow/`, which the agent may not edit directly — always go through this script.

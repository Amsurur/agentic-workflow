---
name: note
description: Record a correction or lesson in the workflow log (source "note") so the retro can turn it into a lint rule, test, hook or note. Use when the user says something went wrong or should be remembered.
argument-hint: "what was wrong"
model: sonnet
effort: low
compensates: corrections said in chat are forgotten by the next session
allowed-tools:
  - Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/check.mjs note --stdin *)
---

Pass the text on stdin with a quoted heredoc, so quotes, `$( )` or backticks in it stay plain text:

```bash
node ${CLAUDE_PLUGIN_ROOT}/scripts/check.mjs note --stdin <<'AW_NOTE_END_9F2C'
$ARGUMENTS
AW_NOTE_END_9F2C
```

Then repeat back in one line what was recorded.
The log lives in `.workflow/`, which the agent may not edit directly — always go through this script.

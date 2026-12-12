# ADR-0041: Test commands run through an output filter that keeps only failures and the summary

- **Status:** proposed
- **Date:** 2026-10-22

## Context
A green test run prints hundreds of lines the agent never needs, and a red one buries the few failing tests in noise.
Both cost context (ADR-0029 asks for short test output). The agent calls the test command through Bash, so the only
place that sees every such call is a PreToolUse hook on `Bash`.

## Decision
- `scripts/test-filter.mjs -- <cmd…>` runs the command through the shell in the current directory, captures stdout and
  stderr, and exits with the child's exit code.
- For recognised output (vitest, jest, node:test in spec and TAP form, playwright) it prints only the failing tests with
  their error lines plus the summary; with exit 0 only the summary.
- It prints everything unchanged when the output is not recognised, or when the exit code is not 0 and no failure could
  be parsed. It never hides a failure and never changes the exit code.
- A PreToolUse hook on `Bash` (workflow projects only) rewrites the command to `node <plugin root>/scripts/test-filter.mjs -- <original>`
  through `updatedInput` when the trimmed command equals `commands.test`, or `commands.test_one` with `{file}` replaced
  by exactly one argument matching `/^[\w./@+-]+$/`. Anything else, a command with shell operators and a command that
  already runs the filter is left alone. Any error means no rewrite (fail open).
- The hook never sets `permissionDecision`: it does not auto-allow the command, the user's permission settings still apply.

## Alternatives considered
- **A reporter flag per tool** (`--reporter=dot`) — differs per tool and per version, hides nothing the agent could not already see only in part, and needs the config to know the tool.
- **A skill that tells the agent to pipe through `tail`** — advice, not a guarantee; loses failures above the cut.
- **Wrap every Bash command** — changes commands the user never meant to filter.

## Consequences
- Less test output in the context; the same exit code, so gates and `Stop` checks behave as before.
- Risk: whether Claude Code applies `updatedInput` from a PreToolUse hook that gives no permission decision must be
  confirmed live in the sandbox walk (003). If it does not, the rewrite needs a decision and that is a user decision
  (auto-allow of the exact test command), not ours.
- New output formats of the test tools may stop being recognised; the filter then passes everything through, so the
  failure mode is "no saving", not "lost output".

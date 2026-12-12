---
name: review-tz
description: Get a fresh read-only review of the TZ (aw:tz-reviewer), save it to tz/review-<date>.md, show the findings, and ask the user to approve the TZ only when nothing blocking is left (gate 1). On approval set version 1.0, commit and tag locally.
disable-model-invocation: true
model: sonnet
effort: medium
compensates: authors approve their own TZ; a fresh reviewer and a hard "no approval while blocking findings" rule stop vague requirements from reaching code
allowed-tools:
  - Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/check.mjs tz *)
  - Bash(git add *)
  - Bash(git commit *)
---

Talk to the user in `${user_config.explain_language}`.

## Result this command must leave
- `node ${CLAUDE_PLUGIN_ROOT}/scripts/check.mjs tz` ran first; structure problems → tell the user to fix them via `/aw:write-tz`, don't review a broken TZ.
- The `aw:tz-reviewer` agent ran **in the foreground** (never in the background) with only the paths `tz/TZ.md`, `tz/features.md`, `tz/discovery.md`.
- `tz/review-<YYYY-MM-DD>.md` written with its findings, each marked `[blocking]` or `[optional]` under `## Findings`; shown to the user. Verify each finding yourself against the TZ before keeping it; drop what isn't real.
- A re-run after fixes writes a new review file (same date → add `-2`); the **latest** file is the one that counts. A finding is resolved when its line is struck through (`~~…~~`) or marked `✔ fixed`.
- **No approval request** while the latest review has an unresolved `[blocking]` finding, or while `node ${CLAUDE_PLUGIN_ROOT}/scripts/check.mjs tz --for-approval` is not OK (assumptions or open questions left, structure problems). Say what is left instead — the client questions, the findings — and stop. The agent never contacts the client.
- When both are clean: show the TZ summary in `${user_config.explain_language}` and the optional findings, and ask the user to approve («утверждаю»). The client's confirmation of the TZ is the user's job.

## After the user says «утверждаю»
1. Set `status: approved` and `version: 1.0` in `tz/TZ.md` (frontmatter only; the hook re-checks `--for-approval` and refuses otherwise — if it refuses, report what it names).
2. Commit `tz: approve v1.0` (TZ, features, the review file), then create the **local** tag `tz-v1.0` (`git tag tz-v1.0`).
3. Push the commit and the tag **only after the user says "go"**.
4. Next step: `/aw:spec 001` for the first feature of `tz/features.md`.

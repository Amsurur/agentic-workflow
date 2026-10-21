---
name: spec
description: Start a feature — write changes/NNN-slug/spec.md (what and why, ACs in EARS with IDs), ask open questions one at a time, get a fresh read-only review, then ask the user to approve (gate 2). Use for any M/L feature; S fixes go on a fix/ branch instead.
argument-hint: NNN "short feature description"
disable-model-invocation: true
model: opus
effort: high
compensates: without a written, reviewed contract the agent fills gaps with plausible business logic before any code exists
allowed-tools:
  - Bash(git switch -c *)
  - Bash(git add *)
  - Bash(git commit *)
---

Request: $ARGUMENTS  (feature number `$0`)

For an L feature, think it through at full depth (ultrathink) before writing the ACs (ADR-0024).

## Result this command must leave
- On branch `work/<YYYY-MM-DD>-$0-<slug>` (create it from `branches.base` in `workflow.config.json` if you are elsewhere; `<slug>` = 2–4 kebab-case words).
- `changes/$0-<slug>/spec.md`, `status: draft`, built from `${CLAUDE_PLUGIN_ROOT}/templates/spec.md`, written in `project.ui_language`:
  - **Goal** — who gets what, no technology;
  - **Source** — R-IDs from `tz/TZ.md` / `tz/features.md` when they exist;
  - **Acceptance criteria** — one line each: `- $0-ACn — <EARS sentence> · R: <R-ID>`; EARS keywords in the same language as the text (ru: КОГДА / ЕСЛИ … ТО / ПОКА / ГДЕ … СИСТЕМА ДОЛЖНА; en: WHEN / IF … THEN / WHILE / WHERE … THE SYSTEM SHALL); cover error, empty and permission states where they apply;
  - **Must NOT**, **Delta to specs/**, **Open questions**.
- No open questions left: ask them **one at a time** (AskUserQuestion), write each answer into the spec. What the user doesn't know stays an open question — never invent business rules.
- The `aw:spec-reviewer` agent has reviewed the spec (pass it the spec path and `tz/TZ.md` if present). Fix blocking findings; keep the optional ones for the user.
- A short summary for the user in `${user_config.explain_language}`: the ACs, Must NOT, what the reviewer found and what you changed. End by asking the user to approve («утверждаю»).

## After the user approves
Set `status: approved` (only the status line — the hook refuses anything else and refuses without the user's approval), commit `spec($0): approve`, and say the next step: `/aw:plan $0`.

## Stop instead when
- The work is S-size (≤2 files, no new screen / API / permission): tell the user to use a `fix/<slug>` branch.
- The feature isn't in `tz/features.md` while a TZ exists: ask whether to add it via a change request first.

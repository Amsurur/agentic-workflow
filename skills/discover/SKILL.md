---
name: discover
description: Interview the user about the client's idea, one question at a time along a fixed checklist, and write tz/discovery.md — an answer or a client question for every section. Never answers for the user. Re-running asks only what is still open. Use before /aw:write-tz.
model: opus
effort: high
compensates: an agent asked for a TZ invents the business rules it wasn't told; an interview with a fixed checklist makes the gaps visible instead
allowed-tools:
  - Bash(git status *)
---

Talk to the user in `${user_config.explain_language}`. The checklist is `${CLAUDE_PLUGIN_ROOT}/skills/discover/checklist.md` — read it first.

## Result this command must leave
- `tz/inputs/` was read first (every file in it). **Empty or missing → stop and ask the user to describe the idea** in 3–5 lines; save it as `tz/inputs/idea.md`, then continue.
- The interview followed the checklist order: goal and metric → users and roles → entities → scenarios → rules → statuses and transitions → integrations → non-functional → what we do NOT do. **One question at a time** (AskUserQuestion), phrased from what the user and the inputs already said; skip what they already answered.
- **You never answer for the user and never suggest an answer.** "Не знаю" (or similar) goes into the "Спросить клиента" list exactly as the checklist says — the client is contacted by the user, never by you.
- `tz/discovery.md`, built from `${CLAUDE_PLUGIN_ROOT}/templates/discovery.md` (headings unchanged, answers in `project.ui_language`): every section has either the user's answer or a pointer to a client question; no empty sections. Save after each section, so an interrupted interview loses nothing.
- **Re-run**: an existing `tz/discovery.md` is read first; ask only the sections that are empty and the open "Спросить клиента" items (offer the user to answer them now if the client has replied; answered items are removed from the list). Never rewrite answers the user already gave.
- A short summary for the user in `${user_config.explain_language}`: the answered sections, the client questions (as a list to send), and the next step — `/aw:write-tz`, or send the questions to the client first and re-run `/aw:discover`.

## Stop instead when
- `workflow.config.json` is missing → tell the user to run `/aw:init-project`.

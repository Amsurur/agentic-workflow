---
name: write-tz
description: Build the product TZ (tz/TZ.md, draft 0.1) and tz/features.md from tz/discovery.md and tz/inputs/ — nine fixed sections, every requirement with an ID, a priority and a source or [ASSUMPTION]. Maps a client's ready TZ into the same sections. Use after /aw:discover.
disable-model-invocation: true
model: opus
effort: high
compensates: a TZ written from memory of a conversation loses sources and quietly turns guesses into requirements; every line here is traced or marked
allowed-tools:
  - Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/check.mjs tz *)
  - Bash(git add *)
  - Bash(git commit *)
---

Talk to the user in `${user_config.explain_language}`; the TZ itself is written in `project.ui_language`.

## Result this command must leave
- `tz/TZ.md` built from `${CLAUDE_PLUGIN_ROOT}/templates/TZ.md`, `status: draft`, `version: 0.1`, the nine headings `## 1.` … `## 9.` unchanged in order: goal and metric · glossary · roles and permissions · entities and statuses · functional requirements · non-functional requirements · out of scope · assumptions · open questions.
- Every functional requirement is one line `- R-NNN [MVP|later] — <text> (D: <discovery section>)`: unique ID, a priority, and a source in `tz/discovery.md`. What you had to infer — not heard from the user or the client — has `[ASSUMPTION]` instead of `(D: …)` and is listed in section 8. The same goes for a role, permission, status, rule or number you inferred in **any other section**: mark that line `[ASSUMPTION]` and list it in section 8. Once an assumption is confirmed, replace the marker with its source (or drop the line) and remove it from section 8. Never turn a guess into a plain requirement; never invent roles, rules or numbers.
- Open questions of the TZ (section 9) = the "Спросить клиента" items of `discovery.md` that block a requirement; "(нет)" if none.
- Cover empty, error, no-permission and offline states wherever a role acts; every status in section 4 has its transitions.
- **Client TZ** (a file in `tz/inputs/` that init-project copied): its text is moved into the nine sections as written; anything the nine sections need that it lacks is marked `[ASSUMPTION]`. The original file stays unchanged.
- `tz/features.md` built from `${CLAUDE_PLUGIN_ROOT}/templates/features.md`: table `Feature | R-IDs | Order`, every `[MVP]` requirement in at least one feature, MVP order.
- `node ${CLAUDE_PLUGIN_ROOT}/scripts/check.mjs tz` ran and the **structure is OK** — fix what it reports. Show the user the counts it prints: `[ASSUMPTION]`, open questions and items in section 8 (all three must reach 0 before approval; they are not errors for a draft).
- Commit `tz: draft 0.1` (`tz/TZ.md`, `tz/features.md`).
- Next step, one line: `/aw:review-tz`; and which assumptions/questions the user should settle with the client first.

## Stop instead when
- `tz/discovery.md` is missing or has empty sections → tell the user to run `/aw:discover` first.
- `tz/TZ.md` exists with `status: approved` → **do not edit it.** An approved TZ changes only through a change request (`tz/changes/CR-NNN.md`); that process is not part of this plugin yet — say so.
- `tz/TZ.md` exists as a draft → read it, update it in place (keep requirement IDs stable) and bump the draft version minor (0.2, 0.3…) — never renumber.

# TZ — from the client's idea to an approved TZ now

Truth about the system (ADR-0003). Changed by: `changes/003-init-tz-web` (ADDED everything below), `fix/tz-assumptions` (assumptions count in every section).
Code: `skills/{discover,write-tz,review-tz}/SKILL.md`, `agents/tz-reviewer.md`, `scripts/lib/tz.mjs` (parser and checks), `scripts/lib/gates.mjs` (approval); formats: `templates/{discovery,TZ,features}.md`.
Before this: [`project-setup.md`](project-setup.md). After it: `/aw:spec` in [`feature-cycle.md`](feature-cycle.md).

| Command | Needs | Leaves behind | Model |
|---|---|---|---|
| `/aw:discover` | `workflow.config.json`; an empty `tz/inputs/` → asks for the idea first and saves it as `tz/inputs/idea.md` | `tz/discovery.md`: every section has the user's answer or a client question | opus · high |
| `/aw:write-tz` | `tz/discovery.md` without empty sections | `tz/TZ.md` (draft 0.1) and `tz/features.md`, `check.mjs tz` OK, commit `tz: draft 0.1` | opus · high |
| `/aw:review-tz` | a TZ whose structure is OK | `tz/review-<date>.md`; after the user's «утверждаю» — `approved`, version 1.0, commit, local tag `tz-v1.0` | sonnet · medium |

`aw:tz-reviewer` (Read, Grep, Glob; opus · high) is used by `/aw:review-tz`. It gets only the paths of `TZ.md`, `features.md` and `discovery.md`, never the interview.

## `/aw:discover`
- One question at a time, in checklist order: goal and metric → users and roles → entities → scenarios → rules → statuses and transitions → integrations → non-functional → what we don't do.
- The agent never answers for the user and never suggests an answer. "Не знаю" becomes `- [ ] <section>: <question>` under «Спросить клиента»; that section then counts as filled. The user contacts the client, never the agent.
- Saved after each section. A re-run asks only empty sections and open client questions and keeps the answers already given.

## TZ format
- Frontmatter `status` and `version`, then nine headings `## 1.` … `## 9.`: goal and metric · glossary · roles and permissions · entities and statuses · functional requirements · non-functional · out of scope · assumptions · open questions. The checks read the numbers, not the titles, so any language works.
- A requirement is one line: `- R-NNN [MVP|later] — <text> (D: <discovery section>)`, or `[ASSUMPTION]` instead of `(D: …)` when nobody said it. IDs are never renumbered. In sections 8 and 9 a line that starts with an R-ID refers to a requirement and is not one.
- An assumption is any line with `[ASSUMPTION]` (any case, a note inside is fine, also wrapped onto the next line: `[ASSUMPTION: …]`), in any section, headings included. Section 8 lists them; its own lines are counted separately.
- An open question is a list item in section 9; «(нет)» / "none" means empty.
- `features.md` — the first table: feature | R-IDs | order.
- A client's ready TZ stays unchanged in `tz/inputs/`; `/aw:write-tz` maps its text into the nine sections and marks what is missing `[ASSUMPTION]`.

## `check.mjs tz`
`node scripts/check.mjs tz [--for-approval] [--dir <project>] [--json]` — exit 0 OK, 1 problems, 2 no `tz/TZ.md`. Problems:
- a missing section; a requirement ID in the wrong format or repeated; a requirement without a priority, or with neither a source nor `[ASSUMPTION]`;
- no `features.md`; an R-ID in it that the TZ doesn't have; an `[MVP]` requirement in no feature.

It also prints three counts: marked lines outside section 8, open questions, and items in section 8 (any text other than «(нет)» / "none" counts). They are problems only with `--for-approval`, so an approved TZ has no marker and an empty section 8.

## Review and approval (gate 1)
- The review file lists findings as `[blocking]` or `[optional]`. A finding is resolved when struck through or marked `✔ fixed`; the latest review file counts.
- `/aw:review-tz` doesn't ask for approval while a blocking finding is unresolved or `--for-approval` finds problems. The first half is an instruction to the agent; no hook reads the review file.
- The hook refuses `status: approved` while `--for-approval` finds problems in the text about to be written, even after the user's «утверждаю», and names them ([`gates.md`](gates.md)).
- The tag is local. The commit and the tag are pushed only after "go". The client's confirmation is the user's job.
- An approved TZ is frozen; the hook points to a change request (`tz/changes/CR-NNN.md`).
- From then on `check.mjs analyze` reports every `R-NNN` in a spec that the TZ doesn't have.

## Known gaps
- The checks see only marked or listed assumptions. An unmarked guess is for `aw:tz-reviewer` and the user to catch.
- Section 9 counts only list items: a question written as plain text doesn't block approval.
- There is no command that applies a change request to an approved TZ.
- With a client TZ, `/aw:init-project` names `/aw:write-tz` as the next step, but that command stops without `tz/discovery.md`: run `/aw:discover` first.
- The headings of `templates/discovery.md` and `templates/TZ.md` are Russian whatever `ui_language` is.
- `/aw:write-tz` and `/aw:review-tz` have not been walked in a live project yet (003, T11).

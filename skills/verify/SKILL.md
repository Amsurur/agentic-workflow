---
name: verify
description: Prove every AC of a feature (checks, ID-named tests, browser/API walk with screenshots), fill evidence.md, run the gate-4 review with read-only lenses sized by budget, fix blocking findings, and draft the PR body with the per-AC report.
argument-hint: NNN
disable-model-invocation: true
model: sonnet
effort: medium
compensates: claims of "it works" without proof, and self-review that confirms instead of attacks
allowed-tools:
  - Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/check.mjs *)
  - Bash(git diff *)
  - Bash(git log *)
  - Bash(git add *)
  - Bash(git commit *)
---

Feature `$0`. Budget: `${user_config.budget}`. Report language: `${user_config.explain_language}`.

## 1. Proof
- Run every command in `workflow.config.json` → `commands` (and `quality.e2e` for critical L scenarios). Paste failing lines, don't summarise them.
- Walk every AC the way `verify.method` says:
  - `browser` — screenshots follow `verify.screenshots`:
    - `playwright` — for every UI-visible AC (one that names something on screen) write a short Playwright script: open `verify.url` (start `verify.dev_server` if it isn't running), do what the AC describes, `page.screenshot({ path: 'changes/$0-*/evidence/$0-ACn.png' })`. It may double as an e2e test named `[$0-ACn] …` under `paths.tests` (`e2e/`);
    - `none` — visible ACs get ⚠️ "нет скриншота" in evidence; walk them with a browser tool only if you have one;
    - a browser tool of the session (if any) is an extra for what the script can't reach, not a replacement;
  - `api` — run the request, keep the request/response excerpt in evidence;
  - `simulator` — the same with the simulator tool; `none` — tests only.
- If `quality.mutation.paths` exist and the diff touches them, run the mutation tool and list surviving mutants as ⚠️.
- Write `changes/$0-*/evidence.md` from `${CLAUDE_PLUGIN_ROOT}/templates/evidence.md`: one row per AC, status ✅ / ⚠️ / ❌ and *what* proves it (test name, screenshot path, walk date and steps).
- `node ${CLAUDE_PLUGIN_ROOT}/scripts/check.mjs evidence $0` must print OK — or every remaining problem goes to "Not done".

## 2. Review (gate 4)
Save the diff for the reviewers: `git diff <branches.base>...HEAD > changes/$0-*/evidence/review.diff`.
Run the lenses **in parallel and in the foreground** — all calls in one message, then wait for every result (never in the background: the verdict needs them). Give each the paths of spec.md, plan.md, evidence.md and review.diff:

| budget | M feature | L feature (`size: L` in spec.md) |
|---|---|---|
| `pro` | 2 calls: `aw:review-ac` (also apply the Must NOT / security lens) and `aw:review-tests` (also apply the standards lens) | all 4: `aw:review-ac`, `aw:review-safety`, `aw:review-standards`, `aw:review-tests` |
| `max` / `api` | all 4 | all 4 |

Then verify the findings yourself: keep a finding only if it names `file:line` **and** a failure scenario you can confirm in the code. Blocking = breaks an AC, violates Must NOT, a security/permission hole, or a real bug; the rest is optional (ADR-0033) — list optional ones once, don't add code for cases the spec doesn't require.
Fix blocking findings the same way as in implement (test first, then code, commit), then run **one** combined lens on the new diff to confirm.

## 3. Report and PR body
- Per-AC report from `${CLAUDE_PLUGIN_ROOT}/templates/report.md` (✅ / ⚠️ / ❌ / ↔, **Not done**, **Unsure about**).
- Draft `changes/$0-*/evidence/pr-body.md` in `${user_config.explain_language}`: what and why · how (decisions, ADRs) · per-AC table with evidence links and screenshots · deviations and not done · how to check by hand · risks · files by area (ADR-0030). End with the attribution line your environment requires for PR descriptions.
- Set evidence.md `status: review` (`done` only when every row is ✅ and the review has no open blocking findings), commit, and ask the user whether to push and open the PR (`gh pr create --base <branches.base> --body-file …`). Push only after the user says go.

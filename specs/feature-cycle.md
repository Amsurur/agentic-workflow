# Feature cycle — how the commands drive a feature now

Truth about the system (ADR-0003). Changed by: `changes/002-feature-cycle-skills` (ADDED), `changes/003-init-tz-web` (screenshots by `verify.screenshots`).
Commands are plugin skills, invoked as `/aw:<name>` (ADR-0040); agents are `aw:<name>`. Settings come from the plugin's
`userConfig`: `budget` (`pro` default) and `explain_language` (`ru` default) (ADR-0039). Gates are enforced by the hooks in [`gates.md`](gates.md).
Before the first feature: [`project-setup.md`](project-setup.md) and [`tz.md`](tz.md).

| Command | Needs | Leaves behind | Model |
|---|---|---|---|
| `/aw:spec NNN "…"` | nothing (S work → told to use `fix/`) | branch `work/<date>-NNN-<slug>`, `changes/NNN-<slug>/spec.md` (draft, EARS ACs with IDs and `R:`), open questions asked one at a time, `aw:spec-reviewer` findings; approved only after the user's «утверждаю» | opus · high |
| `/aw:plan NNN` | approved spec | `plan.md` (draft): decisions (+ ADRs `proposed`), tasks `Tn · AC · files`, coverage matrix; `check.mjs analyze` OK; approved after the user's approval; next step: fresh session | opus · high |
| `/aw:implement NNN [Tn…]` | approved plan (otherwise stops) | per task: `test(NNN): Tn red — [NNN-ACn]` → `feat(NNN): Tn …` → tick; mechanical tasks via `aw:implementer` in the foreground, re-checked; per-AC report with «Не сделано» / «Не уверен» | sonnet · medium |
| `/aw:verify NNN` | implemented tasks | checks run, `evidence.md` per AC (+ screenshots for `browser`, see below), `check.mjs evidence` OK, `evidence/review.diff`, review lenses in parallel (pro: M 2 merged, L 4; max/api: 4), blocking vs optional, `evidence/pr-body.md`; asks before push | sonnet · medium (lenses opus) |
| `/aw:archive NNN` | evidence `done` | delta applied to `specs/<capability>.md`, folder in `changes/archive/`, commit on the feature branch (or a short archive branch if already merged), retro from the log, merged local branch deleted with `-d` | sonnet · low |
| `/aw:start` | — | state, merged branches offered for cleanup, plan for today; waits for go | sonnet · low |
| `/aw:stop` | — | checks, `PROGRESS.md` (one next step), proposed commits; push only after go | sonnet · low |
| `/aw:note "…"` | — | `source: note` entry via `scripts/check.mjs note` (redacted) | sonnet · low |

## Screenshots in `/aw:verify`
With `verify.method: browser`, `verify.screenshots` decides how an AC that names something on screen is proven:
- `playwright` — a short script per AC opens `verify.url` (starting `verify.dev_server` if needed), does what the AC says and saves `changes/NNN-*/evidence/NNN-ACn.png`; it may double as an e2e test named `[NNN-ACn] …`;
- `none` — such ACs get ⚠️ «нет скриншота».

Not proven live yet: 002-AC7 waits for the 003 walk (T11).

## Agents
| Agent | Tools | Model | Used by |
|---|---|---|---|
| `aw:spec-reviewer` | Read, Grep, Glob | opus · high | `/aw:spec` |
| `aw:review-ac`, `aw:review-safety`, `aw:review-standards`, `aw:review-tests` | Read, Grep, Glob | opus · high | `/aw:verify` |
| `aw:implementer` | Read, Edit, Write, Bash, Grep, Glob (no Agent) | sonnet · medium | `/aw:implement` |

Review output contract: `## Verdict per AC` (✅ / ❌ / ⛔) then `## Findings` as `[blocking|optional] path:line — scenario`.

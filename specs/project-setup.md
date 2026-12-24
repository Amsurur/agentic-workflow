# Project setup — how a project gets the workflow now

Truth about the system (ADR-0003). Changed by: `changes/003-init-tz-web` (ADDED everything below).
Code: `skills/init-project/SKILL.md` (asks) → `scripts/init.mjs` (writes) → `scripts/lib/checks.mjs` `doctor` (checks); data: `profiles/web/profile.json`, `templates/`.
What happens after setup: [`tz.md`](tz.md), then [`feature-cycle.md`](feature-cycle.md).

| Command | Needs | Leaves behind | Model |
|---|---|---|---|
| `/aw:init-project` | nothing; an invalid `workflow.config.json` stops it | the skeleton below, the doctor result, a proposed first commit; never pushes | sonnet · low |
| `/aw:workflow-guide` | nothing | nothing — read-only: feature → step → next command, answers with references to project files | sonnet · low |

## `/aw:init-project`
- Asks **one at a time**, only what `workflow.config.json` doesn't answer yet: project type, name, `ui_language`, base branch (current / another one), client TZ, MCP servers, Playwright screenshots.
- Only the `web` type exists. `backend`, `mobile` and `monorepo` are valid values of `project.type` in the config, but have no profile: the command says "not available yet" and `init.mjs` exits 2.
- Playwright is installed only after the user agrees to the named download; a refusal gives `verify.screenshots: none`.
- With a GitHub `origin` and a signed-in `gh`, offers auto-delete of merged branches and turns it on only after "go"; otherwise says why the step is skipped.
- Ends with `check.mjs doctor`; every `FAIL` is shown as a next step, not as an error of the command.

## `scripts/init.mjs`
`node scripts/init.mjs [--profile web] [--name <n>] [--ui <lang>] [--base <branch>] [--tz client <path>|none] [--mcp browser,figma|none] [--screenshots playwright|none] [--dir <project>] [--json]`

Prints what was created / merged / skipped, then next steps. It installs nothing and commits nothing. A wrong flag value, an unknown server, a missing client TZ or a config that isn't valid JSON → exit 2, nothing written.

| Path | When absent | When present |
|---|---|---|
| `workflow.config.json` | built from the profile and the flags | skipped, whatever the flags say |
| `CLAUDE.md`, `PROGRESS.md` | from `templates/` (`CLAUDE.md` ≤ 150 lines, with "Compact instructions") | skipped |
| `tz/inputs/`, `specs/`, `changes/archive/`, `docs/adr/` | created with `.gitkeep` | skipped |
| `docs/WORKFLOW.md` | copy of the plugin's `docs/FLOW.md` with a "generated" header; listed in `paths.generated` | skipped — a newer plugin doesn't refresh it |
| `.claude/settings.json` | marketplace + `enabledPlugins` for `aw` | missing keys added, existing values kept; invalid JSON → skipped |
| `.gitignore` | `.workflow/local/` | the line is added if missing |
| `.mcp.json` | only the chosen servers; none chosen → no file | missing servers added |
| `tz/inputs/<client file>` | unchanged copy of the client's TZ (`--tz client`) | skipped |

A second run in a row changes nothing.

## Web profile
- **Commands** — `typecheck`, `lint`, `test`, `build`, each only if `package.json` has that script, run with the package manager of the lock file (pnpm / yarn / bun, otherwise npm). `test_one` is added when `test` exists and vitest or jest is a dependency. No `package.json` → `commands` is empty and the next steps name the scripts to add.
- **Verify** — `method: browser`; `dev_server` from the `dev` or `start` script; `url` is `http://localhost:5173` with Vite, otherwise `http://localhost:3000`.
- **Paths** — source `src/`; tests `src/`, `e2e/`; protected `.env`, `.env.*`, `dist/`, `node_modules/`.
- **Branches** — `base` from the flag (default `main`); protected: the base branch and `main`.
- **Offered** — MCP servers `browser` and `figma`, and the TypeScript language server plugin (printed as an optional step).

## `check.mjs doctor`
`node scripts/check.mjs doctor [--dir <project>] [--json]` (ADR-0043) — one `OK` / `FAIL` / `SKIP` line per item, exit 1 on any `FAIL`:
- the config exists and is valid; the four skeleton folders exist;
- every command in `commands` runs once (5 minutes at most each); empty ones and templates with `{file}` are `SKIP`.

An empty `commands` object gives no command lines, so doctor is OK for a project with nothing to run.

## Guide hint
In a workflow project the SessionStart hook adds one line about `/aw:workflow-guide` while `.workflow/local/guide-shown` is absent, and writes that marker at once — so it shows once per machine (the folder is not committed).

## Known gaps
- Adding `package.json` scripts later and re-running `init-project` does **not** fill `commands`: the config already exists and is skipped, although the printed step says "re-run". The user edits `workflow.config.json`.
- Links in `docs/WORKFLOW.md` point to the plugin's ADRs, which a project doesn't have.
- `/aw:plan` names the template `docs/adr/0000-template.md`; `init-project` doesn't create it.
- `doctor` runs commands through the system shell; on Windows that is `cmd.exe`, so a command that needs bash (`CI=1 npm test`, `./run.sh`) gives a false `FAIL`.

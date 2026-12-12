---
name: init-project
description: Set up a new project for the workflow — ask only what workflow.config.json doesn't answer yet, run the plugin's init script, show what was created / merged / skipped, end with the doctor check and propose the first commit. Use once in an empty or existing project folder.
disable-model-invocation: true
model: sonnet
effort: low
compensates: a hand-made project skeleton drifts between projects, and a model asked to "set it up" overwrites or forgets files; the script is deterministic, the skill only asks
allowed-tools:
  - Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/init.mjs *)
  - Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/check.mjs doctor *)
  - Bash(git status *)
  - Bash(git remote *)
  - Bash(git add *)
  - Bash(git commit *)
  - Bash(gh auth status *)
---

Talk to the user in `${user_config.explain_language}`.

## Result this command must leave
- Only questions that `workflow.config.json` (if it exists) doesn't already answer were asked — **one at a time** (AskUserQuestion), in this order:
  1. project type — only `web` exists; `backend`, `mobile`, `monorepo` → say "not available yet" and stop if the user needs one;
  2. project name;
  3. `ui_language` (the language of UI texts, the TZ and specs);
  4. base branch — offer the current branch (default `main`) and "another one" as two options (a one-option question is rejected by the tool);
  5. does the client already have a TZ? If yes → its file path (it is copied unchanged into `tz/inputs/`);
  6. which of the profile's recommended MCP servers to enable (`browser`, `figma`; none is fine — then no `.mcp.json`);
  7. Playwright screenshots for `/aw:verify`: yes / no.
- `node ${CLAUDE_PLUGIN_ROOT}/scripts/init.mjs --profile web --name <n> --ui <lang> --base <branch> [--tz client <path>|none] [--mcp a,b] [--screenshots playwright|none]` ran once with the answers. Show its **created / merged / skipped** lists and its `next` lines (e.g. which package.json scripts to add). It never overwrites; running it again changes nothing.
- Playwright (only when the user said yes): **before installing, name the download (`@playwright/test` plus a Chromium browser, about 150 MB) and wait for a clear yes.** On yes, install it as a dev dependency with the project's package manager and run the profile's browser-install command (`playwright install chromium`). On no, pass `--screenshots none` — `/aw:verify` will then mark visible ACs ⚠️ "нет скриншота".
- GitHub: if `git remote get-url origin` is a GitHub repo and `gh auth status` succeeds, offer to turn on auto-delete of merged branches (`gh api -X PATCH repos/<owner>/<repo> -f delete_branch_on_merge=true`) and run it **only after the user says "go"**. No remote, not GitHub, or `gh` not signed in → skip and say which of these it was.
- `node ${CLAUDE_PLUGIN_ROOT}/scripts/check.mjs doctor` ran last. Present each `FAIL` line as a next step for the user ("add a `test` script to package.json"), not as an error of this command; `SKIP` needs no action.
- The first commit is proposed (files to add, message `chore: init agentic workflow`); commit only after the user agrees. Never push.
- Next step said in one line: `/aw:discover` — or `/aw:write-tz` when a client TZ was given.

## Stop instead when
- `workflow.config.json` exists and is invalid → show the script's error, ask the user to fix it; don't recreate it.

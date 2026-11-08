# 003 — Barbershop sandbox walk

Sandbox: `~/Desktop/Projects/barbershop-sandbox` (Vite + React + TS + Vitest, local git only, no remote).
Session: `claude --plugin-dir ~/Desktop/Projects/agentic-workflow` (plugin from branch `work/2026-10-21-003-init-tz-web`), auto mode.
Checked from the outside after each step: files in the sandbox + the session transcript (`~/.claude/projects/-Users-amsurur-Desktop-Projects-barbershop-sandbox/*.jsonl`).

## Step 0 — `/aw:init-project` (2026-11-07, run by the user)
- Questions **one at a time** (6 AskUserQuestion calls): ui_language → name → base branch → client TZ → MCP → Playwright. Type `web` not asked (the only profile) — said so. Answers: `en`, `barbershop-sandbox`, `main`, no client TZ, no MCP, Playwright yes. · 003-AC1
- **Playwright download asked separately** («≈150 МБ … Устанавливаю?») → «Да, установить» → `npm install -D @playwright/test && npx playwright install chromium`. Config `verify.screenshots: playwright`. · 003-AC5
- No `origin` → «Нет remote — пропускаю настройку auto-delete merged branches». · 003-AC16
- `check.mjs doctor`: config, 4 folders, typecheck, lint, test, build **OK**, test_one **SKIP**; presented as "nothing to fix". · 003-AC8
- Created: `workflow.config.json` (commands only for existing scripts, npm), `CLAUDE.md` (33 lines, Compact instructions), `PROGRESS.md`, `tz/inputs/`, `specs/`, `changes/archive/`, `docs/adr/`, `docs/WORKFLOW.md`, `.claude/settings.json` (marketplace + `aw@agentic-workflow`); merged `.gitignore` (+`.workflow/local/`); no `.mcp.json`. · 003-AC1, 003-AC3, 003-AC4
- First commit asked first → `d2b60a1 chore: init agentic workflow`; not pushed. Next step named: `/aw:discover`. · 003-AC1
- **Defect found:** the agent first passed `--mcp none`; `init.mjs` rejected it (exit 2) and the agent retried without the flag. Fixed: `3a8193b` (red test) → `25b517f` (`--mcp none` = no servers).
- Not seen yet: the one-time `/aw:workflow-guide` hint — the session started before `workflow.config.json` existed, so the hook was inactive; expected on the next session start. · 003-AC17

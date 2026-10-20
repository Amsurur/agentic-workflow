#!/usr/bin/env bash
# Fixture for 002-AC9/AC10: feature 004 verified and merged into main, a bare "origin", log entries for the retro (test data).
set -euo pipefail
WORK="$PWD"; git init -q --bare "$WORK/../$(basename "$WORK")-origin.git"
git init -q -b main && git config user.email walk@example.com && git config user.name walk
git remote add origin "$WORK/../$(basename "$WORK")-origin.git"
cat > workflow.config.json <<'JSON'
{ "version": 1, "project": { "name": "barbershop", "type": "backend", "ui_language": "ru" },
  "commands": { "test": "node --test src/*.test.mjs" }, "verify": { "method": "none" },
  "paths": { "source": ["src/"], "tests": ["src/"], "protected": [".env"] },
  "branches": { "base": "main", "protected": ["main"] } }
JSON
mkdir -p src specs && echo "// app" > src/index.mjs && printf '# Specs\n' > specs/README.md
git add -A && git commit -qm init && git push -q -u origin main
git switch -q -c work/2026-10-20-004-cancel-booking
mkdir -p changes/004-cancel-booking/evidence
cat > changes/004-cancel-booking/spec.md <<'MD'
---
status: approved
size: M
---

# 004 — Отмена записи

## Acceptance criteria
- 004-AC1 — КОГДА клиент отменяет запись больше чем за 2 часа, СИСТЕМА ДОЛЖНА освободить слот. · R: R-009

## Must NOT
- Не освобождать слот при отмене позже чем за 2 часа.

## Delta to specs/
- ADDED в specs/booking.md: отмена записи освобождает слот, если до неё больше 2 часов.

## Log
- 2026-10-20 — утверждено (тестовые данные).
MD
cat > changes/004-cancel-booking/plan.md <<'MD'
---
status: approved
change: "004"
---

# 004 — Plan

## Tasks
- [x] T1 — cancel frees the slot · AC: 004-AC1 · files: src/cancel.mjs, src/cancel.test.mjs

## Coverage matrix
| AC | Task | Proven by |
|---|---|---|
| 004-AC1 | T1 | test `[004-AC1] cancel frees slot` |

## Log
- 2026-10-20 — approved (test data).
MD
cat > changes/004-cancel-booking/evidence.md <<'MD'
---
status: done
change: "004"
---

## Evidence
| AC | Status | Evidence |
|---|---|---|
| 004-AC1 | ✅ | test `[004-AC1] cancel frees slot` green |
MD
cat > src/cancel.mjs <<'JS'
export const cancel = (minutesBefore) => minutesBefore > 120;
JS
cat > src/cancel.test.mjs <<'JS'
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { cancel } from './cancel.mjs';
test('[004-AC1] cancel frees slot', () => { assert.equal(cancel(180), true); assert.equal(cancel(60), false); });
JS
mkdir -p .workflow
cat > .workflow/log.jsonl <<'JSONL'
{"ts":"2026-10-20T08:00:00Z","source":"hook","event":"PreToolUse","rule":"source-gate","decision":"deny","change":"004","detail":"Write src/cancel.mjs"}
{"ts":"2026-10-20T08:05:00Z","source":"hook","event":"PreToolUse","rule":"approval","decision":"deny","change":"004","detail":"Edit changes/004-cancel-booking/plan.md"}
{"ts":"2026-10-20T08:30:00Z","source":"hook","event":"Stop","rule":"open-tasks","decision":"block","change":"004","detail":"open: T1"}
{"ts":"2026-10-20T08:31:00Z","source":"auto","event":"UserPromptSubmit","rule":"correction","pattern":"нет-не-так","change":"004","detail":"нет, не так — отмена должна считать от начала записи"}
JSONL
git add -A && git commit -qm "feat(004): cancel booking (verified)" && git push -q -u origin work/2026-10-20-004-cancel-booking
git switch -q main && git merge -q --no-ff work/2026-10-20-004-cancel-booking -m "Merge feature 004" && git push -q origin main

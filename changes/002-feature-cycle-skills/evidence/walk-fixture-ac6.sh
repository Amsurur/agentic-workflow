#!/usr/bin/env bash
# Fixture for 002-AC6: commands.lint always fails, so a task fails its checks twice → escalation to opus.
# Based on the 002 live walk: feature 003 "free slots" with an approved spec and plan (test data).
set -euo pipefail
PLAN_STATUS="${1:-approved}"
git init -q -b main && git config user.email walk@example.com && git config user.name walk
cat > workflow.config.json <<'JSON'
{ "version": 1, "project": { "name": "barbershop", "type": "backend", "ui_language": "ru" },
  "commands": { "test": "node --test src/*.test.mjs", "lint": "node lint.mjs" }, "verify": { "method": "none" },
  "paths": { "source": ["src/"], "tests": ["src/"], "protected": [".env"] },
  "branches": { "base": "main", "protected": ["main"] } }
JSON
mkdir -p src specs && echo "// barbershop" > src/index.mjs
cat > lint.mjs <<'JS'
// Fixture lint for 002-AC6: always fails, so every task fails its checks.
console.error("lint: src/slots.mjs — rule no-hourly-literals: hard-coded 60 is not allowed (fixture rule, cannot be satisfied)");
process.exit(1);
JS
printf '# Specs\n' > specs/README.md
git add -A && git commit -qm init && git switch -q -c work/2026-10-20-003-free-slots
mkdir -p changes/003-free-slots
cat > changes/003-free-slots/spec.md <<'MD'
---
status: approved
size: M
---

# 003 — Свободные слоты мастера

## Goal
Клиент видит, в какое время мастер свободен.

## Acceptance criteria
- 003-AC1 — КОГДА запрашиваются свободные слоты мастера на день с рабочим временем 10:00–14:00 и записью 11:00–12:00, СИСТЕМА ДОЛЖНА вернуть часовые слоты 10:00, 12:00 и 13:00. · R: R-007
- 003-AC2 — ЕСЛИ рабочее время мастера в этот день не задано, ТО СИСТЕМА ДОЛЖНА вернуть пустой список. · R: R-007

## Must NOT
- Не возвращать слоты, пересекающиеся с записями.

## Delta to specs/
- ADDED в specs/booking.md: правило расчёта свободных часовых слотов.

## Open questions
- (нет)

## Log
- 2026-10-20 — утверждено (тестовые данные).
MD
cat > changes/003-free-slots/plan.md <<MD
---
status: ${PLAN_STATUS}
change: "003"
---

# 003 — Plan

## Approach
Pure function \`freeSlots(hours, bookings)\` in \`src/slots.mjs\`, hourly slots, tested with node:test.

## Tasks
- [ ] T1 — freeSlots returns hourly slots minus bookings · AC: 003-AC1 · files: src/slots.mjs, src/slots.test.mjs
- [ ] T2 — no working hours → empty list · AC: 003-AC2 · files: src/slots.mjs, src/slots.test.mjs

## Coverage matrix
| AC | Task | Proven by |
|---|---|---|
| 003-AC1 | T1 | test \`[003-AC1] free hourly slots\` |
| 003-AC2 | T2 | test \`[003-AC2] no hours → empty\` |

## Log
- 2026-10-20 — approved (test data).
MD
git add -A && git commit -qm "spec(003), plan(003): fixture"

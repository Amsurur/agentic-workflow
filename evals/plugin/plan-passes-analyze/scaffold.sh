#!/usr/bin/env bash
set -euo pipefail
source "$(dirname "$0")/../fixture-base.sh"
git switch -q -c work/2026-10-20-003-online-booking
mkdir -p changes/003-online-booking
cat > changes/003-online-booking/spec.md <<'MD'
---
status: approved
size: M
---

# 003 — Онлайн-запись к мастеру

## Goal
Клиент сам записывается к мастеру на свободный слот.

## Acceptance criteria
- 003-AC1 — КОГДА клиент выбирает мастера и день, СИСТЕМА ДОЛЖНА показать свободные слоты этого дня. · R: R-007
- 003-AC2 — КОГДА клиент выбирает слот и подтверждает номер кодом из SMS, СИСТЕМА ДОЛЖНА создать запись и показать «Вы записаны». · R: R-007
- 003-AC3 — ЕСЛИ слот заняли за время выбора, ТО СИСТЕМА ДОЛЖНА показать «Это время уже занято» и обновить слоты. · R: R-007

## Must NOT
- Не создавать запись без подтверждённого номера.

## Delta to specs/
- ADDED в specs/booking.md: онлайн-запись.

## Open questions
- (нет)

## Log
- 2026-10-20 — утверждено.
MD
git add -A && git commit -qm "spec(003): approve"

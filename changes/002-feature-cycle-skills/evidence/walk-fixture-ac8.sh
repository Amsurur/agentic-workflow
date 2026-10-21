#!/usr/bin/env bash
# Fixture for 002-AC8: an L feature already implemented (spec size L, tasks ticked, code + tests) — verify must run all 4 lenses.
set -euo pipefail
bash "$(dirname "$0")/walk-fixture.sh" approved >/dev/null
sed -i '' 's/^size: M/size: L/' changes/003-free-slots/spec.md
sed -i '' 's#"node --test src/"#"node --test src/*.test.mjs"#' workflow.config.json
sed -i '' 's/^- \[ \] T/- [x] T/' changes/003-free-slots/plan.md
cat > src/slots.mjs <<'JS'
// Free hourly slots of a master for one day.
const toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const toTime = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export function freeSlots(hours, bookings = []) {
  if (!hours) return [];
  const out = [];
  for (let s = toMin(hours.start); s + 60 <= toMin(hours.end); s += 60) {
    const busy = bookings.some(b => s < toMin(b.end) && toMin(b.start) < s + 60);
    if (!busy) out.push(toTime(s));
  }
  return out;
}
JS
cat > src/slots.test.mjs <<'JS'
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { freeSlots } from './slots.mjs';
test('[003-AC1] free hourly slots', () => assert.deepEqual(freeSlots({ start: '10:00', end: '14:00' }, [{ start: '11:00', end: '12:00' }]), ['10:00', '12:00', '13:00']));
test('[003-AC2] no hours → empty', () => assert.deepEqual(freeSlots(null, []), []));
JS
git add -A && git commit -qm "test(003): T1 red — [003-AC1]; feat(003): T1, T2 (fixture: already implemented)"

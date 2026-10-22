import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { sessionState } from '../../scripts/lib/state.mjs';
import { loadConfig } from '../../scripts/lib/config.mjs';
import { makeRepo, spec, plan, evidence } from './helpers.mjs';

const WORK = 'work/2026-10-18-003-online-booking';
const C = 'changes/003-online-booking/';
const state = (dir, source = 'compact') => sessionState({ hook_event_name: 'SessionStart', source }, { projectDir: dir, ...loadConfig(dir) });
const lines = s => s.split('\n').length;

test('[001-AC11] state block ≤30 lines with branch, change, status, task, next', () => {
  const dir = makeRepo({ branch: WORK, base: {
    [C + 'spec.md']: spec('003', [[1, 'R-1'], [2, 'R-1']]),
    [C + 'plan.md']: plan('003', [[1, true, [1], 'parse slots'], [2, false, [2], 'handle taken slot'], [3, false, [2]]], []),
  } });
  const s = state(dir);
  assert.ok(lines(s) <= 30);
  assert.match(s, /work\/2026-10-18-003-online-booking/);
  assert.match(s, /003/);
  assert.match(s, /spec: approved/i);
  assert.match(s, /plan: approved/i);
  assert.match(s, /1\/3/);
  assert.match(s, /T2 — handle taken slot/);
  assert.match(s, /\/aw:implement 003/);
  assert.match(s, /compact/);
});

test('[001-AC11] next step follows the flow', () => {
  const next = base => state(makeRepo({ branch: WORK, base }));
  assert.match(next({}), /\/aw:spec 003/);
  assert.match(next({ [C + 'spec.md']: spec('003', [[1, 'R-1']], 'draft') }), /gate 2/i);
  assert.match(next({ [C + 'spec.md']: spec('003', [[1, 'R-1']]) }), /\/aw:plan 003/);
  assert.match(next({ [C + 'spec.md']: spec('003', [[1, 'R-1']]), [C + 'plan.md']: plan('003', [[1, true, [1]]], []) }), /\/aw:verify 003/);
  assert.match(next({ [C + 'spec.md']: spec('003', [[1, 'R-1']]), [C + 'plan.md']: plan('003', [[1, true, [1]]], []),
    [C + 'evidence.md']: evidence('003', [[1, '⚠️', 'no test']]) }), /003-AC1/);
  assert.match(next({ [C + 'spec.md']: spec('003', [[1, 'R-1']]), [C + 'plan.md']: plan('003', [[1, true, [1]]], []),
    [C + 'evidence.md']: evidence('003', [[1, '✅', 'test']]) }), /\/aw:archive 003/);
});

test('[001-AC11] fix, protected branches and a big plan', () => {
  assert.match(state(makeRepo({ branch: 'fix/typo' })), /S fix/);
  assert.match(state(makeRepo({ branch: 'main' })), /No active feature/);
  const many = Array.from({ length: 60 }, (_, i) => [i + 1, false, [1], 'task '.repeat(30)]);
  const s = state(makeRepo({ branch: WORK, base: { [C + 'spec.md']: spec('003', [[1, 'R-1']]), [C + 'plan.md']: plan('003', many, []) } }));
  assert.ok(lines(s) <= 30);
  assert.ok(s.split('\n').every(l => l.length <= 200));
});

test('[001-AC11] config problems are surfaced', () => {
  const dir = makeRepo({ config: { version: 1, project: { name: 'x', type: 'tv', ui_language: 'ru' }, commands: {}, paths: { source: ['src/'] } } });
  assert.match(state(dir), /workflow\.config\.json/);
});

test('[003-AC17] guide hint is shown once and the marker is written', () => {
  const dir = makeRepo({ branch: 'main' });
  const marker = join(dir, '.workflow/local/guide-shown');
  assert.equal(existsSync(marker), false);
  const first = state(dir, 'startup');
  assert.match(first, /\/aw:workflow-guide/);
  assert.equal(existsSync(marker), true, 'marker written at once');
  const second = state(dir, 'resume');
  assert.doesNotMatch(second, /workflow-guide/);
  // Within the limits even with a huge plan; no config → no hint and no marker.
  const many = Array.from({ length: 60 }, (_, i) => [i + 1, false, [1], 'task '.repeat(30)]);
  const big = state(makeRepo({ branch: WORK, base: { [C + 'spec.md']: spec('003', [[1, 'R-1']]), [C + 'plan.md']: plan('003', many, []) } }));
  assert.match(big, /workflow-guide/);
  assert.ok(lines(big) <= 30);
  assert.ok(big.split('\n').every(l => l.length <= 200));
  const bare = makeRepo({ config: null });
  assert.doesNotMatch(state(bare), /workflow-guide/);
  assert.equal(existsSync(join(bare, '.workflow/local/guide-shown')), false);
});

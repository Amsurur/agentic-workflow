import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decideStop } from '../../scripts/lib/gates.mjs';
import { loadConfig } from '../../scripts/lib/config.mjs';
import { makeRepo, plan } from './helpers.mjs';

const WORK = 'work/2026-10-18-003-online-booking';
const PLAN = 'changes/003-online-booking/plan.md';
const decide = (dir, input) => decideStop({ hook_event_name: 'Stop', stop_hook_active: false, ...input }, { projectDir: dir, config: loadConfig(dir).config });
const started = (tasks, status = 'approved') => makeRepo({ branch: WORK, base: { [PLAN]: plan('003', tasks, [], status) } });

test('[001-AC8] stop blocked on open tasks; passes when listed or stop_hook_active', () => {
  const dir = started([[1, true, [1]], [2, false, [1], 'handle taken slot'], [3, false, [2]]]);
  const d = decide(dir, { last_assistant_message: 'All done! Everything works.' });
  assert.equal(d.decision, 'block');
  assert.equal(d.rule, 'open-tasks');
  assert.match(d.reason, /T2/);
  assert.match(d.reason, /T3/);
  assert.match(d.reason, /Not done/);

  assert.equal(decide(dir, { last_assistant_message: 'Report…\n\n## Not done\n- T2 — blocked on API\n- T3 — next session' }).decision, 'allow');
  assert.equal(decide(dir, { last_assistant_message: '**Не сделано:** T2, T3 — продолжу завтра.' }).decision, 'allow');
  assert.equal(decide(dir, { last_assistant_message: '## Not done\n- T2' }).decision, 'block', 'T3 still unlisted');
  assert.equal(decide(dir, { stop_hook_active: true, last_assistant_message: 'done' }).decision, 'allow');
});

test('[001-AC8] does not fire before implementation starts or when everything is done', () => {
  assert.equal(decide(started([[1, false, [1]], [2, false, [1]]]), { last_assistant_message: 'Plan approved.' }).decision, 'allow', 'no ticks, no source changes');
  assert.equal(decide(started([[1, true, [1]], [2, false, [1]]], 'draft'), { last_assistant_message: 'x' }).decision, 'allow', 'plan not approved');
  assert.equal(decide(started([[1, true, [1]], [2, true, [1]]]), { last_assistant_message: 'x' }).decision, 'allow', 'all done');
});

test('[001-AC8] source changes count as started even with no ticks', () => {
  const dir = makeRepo({ branch: WORK, base: { [PLAN]: plan('003', [[1, false, [1]]], []) }, files: { 'src/a.ts': 'x' } });
  assert.equal(decide(dir, { last_assistant_message: 'x' }).decision, 'block');
});

test('[001-AC9] fix branch over 2 source files → M', () => {
  const three = makeRepo({ branch: 'fix/typo', files: { 'src/a.ts': '1', 'src/b.ts': '2', 'src/c.ts': '3', 'docs/x.md': 'd' }, commitFiles: true });
  const d = decide(three, { last_assistant_message: 'fixed' });
  assert.equal(d.decision, 'block');
  assert.equal(d.rule, 'fix-too-big');
  assert.match(d.reason, /M/);
  assert.match(d.reason, /\/aw:spec/);
  const two = makeRepo({ branch: 'fix/typo', files: { 'src/a.ts': '1', 'src/b.ts': '2', 'docs/x.md': 'd' } });
  assert.equal(decide(two, { last_assistant_message: 'fixed' }).decision, 'allow');
});

test('[001-AC10] subagent stop uses the same rule', () => {
  const dir = started([[1, true, [1]], [2, false, [1]]]);
  const d = decide(dir, { hook_event_name: 'SubagentStop', agent_type: 'implementer', last_assistant_message: 'Implemented T1.' });
  assert.equal(d.decision, 'block');
  assert.match(d.reason, /T2/);
});

test('stop allows on protected and other branches', () => {
  assert.equal(decide(makeRepo({ branch: 'main' }), { last_assistant_message: 'x' }).decision, 'allow');
});

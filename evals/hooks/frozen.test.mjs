import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { decidePreToolUse } from '../../scripts/lib/gates.mjs';
import { loadConfig } from '../../scripts/lib/config.mjs';
import { makeRepo, spec, plan } from './helpers.mjs';

const WORK = 'work/2026-10-18-003-online-booking';
const SPEC = 'changes/003-online-booking/spec.md';
const PLAN = 'changes/003-online-booking/plan.md';
const decide = (dir, input) => decidePreToolUse(input, { projectDir: dir, config: loadConfig(dir).config });
const edit = (dir, rel, old_string, new_string) => ({ tool_name: 'Edit', tool_input: { file_path: join(dir, rel), old_string, new_string } });
const writeAll = (dir, rel, content) => ({ tool_name: 'Write', tool_input: { file_path: join(dir, rel), content } });

const approvedSpec = spec('003', [[1, 'R-007']]);
const approvedPlan = plan('003', [[1, false, [1]], [2, false, [1]]], [[1, 'T1', 'test']]);
const repo = () => makeRepo({ branch: WORK, base: { [SPEC]: approvedSpec, [PLAN]: approvedPlan, 'tz/TZ.md': '---\nstatus: approved\n---\n\n# TZ\n- R-007 — booking\n' } });

test('[001-AC7] blocks protected paths', () => {
  const dir = repo();
  for (const rel of ['.env', 'apps/web/.env.local', 'dist/app.js']) {
    const d = decide(dir, writeAll(dir, rel, 'x'));
    assert.equal(d.decision, 'deny', rel);
    assert.equal(d.rule, 'protected-path');
  }
});

test('[001-AC6] freezes approved body, allows ticks and Log', () => {
  const dir = repo();
  const body = decide(dir, edit(dir, SPEC, 'THE SYSTEM SHALL y', 'THE SYSTEM SHALL z'));
  assert.equal(body.decision, 'deny');
  assert.equal(body.rule, 'frozen-artifact');

  assert.equal(decide(dir, edit(dir, PLAN, '- [ ] T1 —', '- [x] T1 —')).decision, 'allow', 'task tick');
  assert.equal(decide(dir, edit(dir, PLAN, '## Log\n- created\n', '## Log\n- created\n- 2026-10-19 — T1 done\n')).decision, 'allow', 'log line');
  assert.equal(decide(dir, writeAll(dir, PLAN, approvedPlan.replace('- [ ] T2 —', '- [x] T2 —') + '- note\n')).decision, 'allow', 'full rewrite with ticks + log');
  assert.equal(decide(dir, edit(dir, PLAN, 'do it', 'do something else')).decision, 'deny', 'task text');
});

test('[001-AC6] status can move forward but not back to draft', () => {
  const dir = repo();
  assert.equal(decide(dir, edit(dir, SPEC, 'status: approved', 'status: in-progress')).decision, 'allow');
  const back = decide(dir, edit(dir, SPEC, 'status: approved', 'status: draft'));
  assert.equal(back.decision, 'deny');
  assert.match(back.reason, /draft/);
});

test('[001-AC6] approved TZ changes only through a change request', () => {
  const dir = repo();
  const d = decide(dir, edit(dir, 'tz/TZ.md', 'booking', 'booking and payments'));
  assert.equal(d.decision, 'deny');
  assert.match(d.reason, /CR-/);
});

test('draft artifacts and new files stay writable', () => {
  const dir = makeRepo({ branch: WORK, base: { [SPEC]: spec('003', [[1, 'R-1']], 'draft') } });
  assert.equal(decide(dir, edit(dir, SPEC, 'THE SYSTEM SHALL y', 'THE SYSTEM SHALL z')).decision, 'allow');
  assert.equal(decide(dir, writeAll(dir, 'changes/003-online-booking/plan.md', '# new')).decision, 'allow');
});

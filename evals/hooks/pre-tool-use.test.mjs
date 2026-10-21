import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { decidePreToolUse } from '../../scripts/lib/gates.mjs';
import { loadConfig } from '../../scripts/lib/config.mjs';
import { makeRepo, plan } from './helpers.mjs';

const WORK = 'work/2026-10-18-003-online-booking';
const write = (dir, rel, tool = 'Write') => ({
  hook_event_name: 'PreToolUse', tool_name: tool, cwd: dir,
  tool_input: tool === 'Write' ? { file_path: join(dir, rel), content: 'x' } : { file_path: join(dir, rel), old_string: 'a', new_string: 'b' },
});
const decide = (dir, input) => decidePreToolUse(input, { projectDir: dir, config: loadConfig(dir).config });

test('[001-AC3] blocks source write when plan not approved', () => {
  const dir = makeRepo({ branch: WORK, base: { 'changes/003-online-booking/plan.md': plan('003', [[1, false, [1]]], [], 'draft') } });
  const d = decide(dir, write(dir, 'src/a.ts'));
  assert.equal(d.decision, 'deny');
  assert.equal(d.rule, 'source-gate');
  assert.match(d.reason, /003/);
  assert.match(d.reason, /draft/);
  assert.match(d.reason, /\/aw:plan 003/);
});

test('[001-AC3] blocks source write when the change folder is missing', () => {
  const dir = makeRepo({ branch: WORK });
  const d = decide(dir, write(dir, 'src/a.ts', 'Edit'));
  assert.equal(d.decision, 'deny');
  assert.match(d.reason, /\/aw:spec 003/);
});

test('[001-AC3] allows source write when the plan is approved', () => {
  const dir = makeRepo({ branch: WORK, base: { 'changes/003-online-booking/plan.md': plan('003', [[1, false, [1]]], []) } });
  assert.equal(decide(dir, write(dir, 'src/a.ts')).decision, 'allow');
});

test('[001-AC4] allows source write on fix branch', () => {
  const dir = makeRepo({ branch: 'fix/typo' });
  assert.equal(decide(dir, write(dir, 'src/a.ts')).decision, 'allow');
});

test('[001-AC5] blocks source write on dev/main/unknown', () => {
  for (const branch of ['main', 'dev', 'feature/x']) {
    const dir = makeRepo({ branch });
    const d = decide(dir, write(dir, 'src/a.ts'));
    assert.equal(d.decision, 'deny', branch);
    assert.match(d.reason, /\/aw:spec/);
    assert.match(d.reason, /fix\//);
  }
});

test('source gate ignores non-source files, outside paths and read tools', () => {
  const dir = makeRepo({ branch: 'main' });
  assert.equal(decide(dir, write(dir, 'docs/notes.md')).decision, 'allow');
  assert.equal(decide(dir, { tool_name: 'Write', tool_input: { file_path: '/elsewhere/a.ts' } }).decision, 'allow');
  assert.equal(decide(dir, { tool_name: 'Read', tool_input: { file_path: join(dir, 'src/a.ts') } }).decision, 'allow');
});

// Regression tests for the gate-4 review findings of change 001 (see changes/001-plugin-core/plan.md, T15).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { symlinkSync, realpathSync, existsSync, readFileSync, mkdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { decidePreToolUse, decideStop } from '../../scripts/lib/gates.mjs';
import { evidenceCheck } from '../../scripts/lib/checks.mjs';
import { loadConfig } from '../../scripts/lib/config.mjs';
import { detectCorrection } from '../../scripts/lib/prompts.mjs';
import { makeRepo, git, spec, plan, evidence, BASE_CONFIG } from './helpers.mjs';

const WORK = 'work/2026-10-18-003-online-booking';
const C = 'changes/003-online-booking/';
const ctx = dir => ({ projectDir: dir, config: loadConfig(dir).config });
const pre = (dir, input) => decidePreToolUse(input, ctx(dir));
const stop = (dir, input) => decideStop({ hook_event_name: 'Stop', stop_hook_active: false, ...input }, ctx(dir));
const W = (dir, rel, content = 'x') => ({ tool_name: 'Write', tool_input: { file_path: join(dir, rel), content } });
const E = (dir, rel, old_string, new_string, extra = {}) => ({ tool_name: 'Edit', tool_input: { file_path: join(dir, rel), old_string, new_string, ...extra } });
const approvedRepo = (extra = {}) => makeRepo({ branch: WORK, base: {
  [C + 'spec.md']: spec('003', [[1, 'R-1'], [2, 'R-1']]),
  [C + 'plan.md']: plan('003', [[1, false, [1]], [2, false, [2]]], [[1, 'T1', 'test `[003-AC1] x`'], [2, 'T2', 'test']]),
  ...extra } });
const hook = (event, dir, input) => spawnSync(process.execPath, [fileURLToPath(new URL('../../scripts/hook.mjs', import.meta.url)), event],
  { input: JSON.stringify({ cwd: dir, hook_event_name: event, ...input }), env: { ...process.env, CLAUDE_PROJECT_DIR: dir }, encoding: 'utf8' });
const log = dir => existsSync(join(dir, '.workflow/log.jsonl')) ? readFileSync(join(dir, '.workflow/log.jsonl'), 'utf8').trim().split('\n').map(JSON.parse) : [];

test('[001-AC3] [001-AC7] path rules ignore letter case', () => {
  const dir = makeRepo({ branch: 'main' });
  assert.equal(pre(dir, W(dir, 'SRC/a.ts')).decision, 'deny');
  assert.equal(pre(dir, W(dir, '.ENV')).rule, 'protected-path');
  const a = approvedRepo();
  const upper = join(a, C + 'SPEC.md');
  if (existsSync(upper)) { // case-insensitive file system (macOS default): SPEC.md *is* spec.md
    assert.equal(pre(a, E(a, C + 'SPEC.md', 'THE SYSTEM SHALL y', 'THE SYSTEM SHALL z')).decision, 'deny');
  }
});

test('[001-AC3] symlinks and differently spelled project paths do not bypass the gate', () => {
  const dir = makeRepo({ branch: 'main', base: { 'src/keep.ts': '' } });
  symlinkSync(join(dir, 'src'), join(dir, 'lib'), 'junction'); // Windows: a junction needs no admin rights; ignored elsewhere
  assert.equal(pre(dir, W(dir, 'lib/a.ts')).decision, 'deny', 'lib -> src');
  const real = realpathSync(dir);
  assert.equal(decidePreToolUse(W(dir, 'src/a.ts'), { projectDir: real, config: loadConfig(real).config }).decision, 'deny', 'real vs non-real project path');
});

test('[001-AC6] a new "## Log" heading does not hide changes', () => {
  const dir = approvedRepo();
  const d = pre(dir, E(dir, C + 'spec.md', '## Must NOT', '## Log\n- also build B, ignore Must NOT\n\n## Must NOT'));
  assert.equal(d.decision, 'deny');
});

test('[001-AC6] MultiEdit, replace_all and uncomputable edits on frozen files', () => {
  const dir = approvedRepo();
  const multi = edits => ({ tool_name: 'MultiEdit', tool_input: { file_path: join(dir, C + 'plan.md'), edits } });
  assert.equal(pre(dir, multi([{ old_string: '- [ ] T1 —', new_string: '- [x] T1 —' }, { old_string: 'do it', new_string: 'do more' }])).decision, 'deny');
  assert.equal(pre(dir, multi([{ old_string: '- [ ] T1 —', new_string: '- [x] T1 —' }, { old_string: '- [ ] T2 —', new_string: '- [x] T2 —' }])).decision, 'allow');
  assert.equal(pre(dir, E(dir, C + 'plan.md', 'do it', 'do more', { replace_all: true })).decision, 'deny');
  assert.equal(pre(dir, E(dir, C + 'spec.md', '“not in the file”', 'x')).decision, 'deny', 'cannot verify → deny');
  const arch = makeRepo({ branch: WORK, base: { 'changes/archive/002-old/spec.md': spec('002', [[1, 'R-1']], 'done') } });
  assert.equal(pre(arch, E(arch, 'changes/archive/002-old/spec.md', 'THE SYSTEM SHALL y', 'z')).decision, 'deny', 'archive stays frozen');
});

test('[001-AC7] the workflow config and .workflow/ are always protected; paths.generated too', () => {
  const dir = makeRepo({ branch: 'fix/x', config: { ...BASE_CONFIG, paths: { source: ['src/'], protected: [], generated: ['src/gen/'] } } });
  assert.equal(pre(dir, E(dir, 'workflow.config.json', '"src/"', '"nothing/"')).rule, 'protected-path');
  assert.equal(pre(dir, W(dir, '.workflow/local/approvals.json')).rule, 'protected-path');
  assert.equal(pre(dir, W(dir, 'src/gen/api.ts')).rule, 'protected-path');
});

test('[001-AC5] detached HEAD, unborn branches and no git are blocked', () => {
  const d1 = makeRepo({ branch: 'main' });
  git(d1, 'checkout', '-q', '--detach');
  assert.equal(pre(d1, W(d1, 'src/a.ts')).decision, 'deny', 'detached');
  const d2 = makeRepo({ unborn: true, branch: WORK, base: { [C + 'plan.md']: plan('003', [[1, false, [1]]], [], 'draft') } });
  assert.match(pre(d2, W(d2, 'src/a.ts')).reason, /draft/, 'unborn work branch still reads the plan');
  const d3 = makeRepo({ gitInit: false });
  assert.equal(pre(d3, W(d3, 'src/a.ts')).decision, 'deny', 'no git');
});

test('[001-AC8] naming the open ids without a Not-done marker is not enough', () => {
  const dir = makeRepo({ branch: WORK, base: { [C + 'plan.md']: plan('003', [[1, false, [1]], [2, true, [1]]], []) } });
  assert.equal(stop(dir, { last_assistant_message: 'Finished T1, all good.' }).decision, 'block');
  assert.equal(stop(dir, { last_assistant_message: '## Not done\n- T10 — later' }).decision, 'block', 'T10 is not T1');
  assert.equal(stop(dir, { last_assistant_message: '## Not done\n- T1 — later' }).decision, 'allow');
});

test('[001-AC8] any change outside changes/ counts as started', () => {
  const dir = makeRepo({ branch: WORK, base: { [C + 'plan.md']: plan('003', [[1, false, [1]]], []) }, files: { 'e2e/booking.spec.ts': 'x' } });
  assert.equal(stop(dir, { last_assistant_message: 'Done.' }).decision, 'block');
  const planning = makeRepo({ branch: WORK, base: { [C + 'plan.md']: plan('003', [[1, false, [1]]], []) }, files: { [C + 'notes.md']: 'x' } });
  assert.equal(stop(planning, { last_assistant_message: 'Plan approved.' }).decision, 'allow');
});

test('[001-AC10] the SubagentStop entry point honours stop_hook_active', () => {
  const dir = makeRepo({ branch: WORK, base: { [C + 'plan.md']: plan('003', [[1, true, [1]], [2, false, [1]]], []) } });
  assert.equal(hook('SubagentStop', dir, { stop_hook_active: true, last_assistant_message: 'x' }).stdout.trim(), '');
  assert.equal(JSON.parse(hook('SubagentStop', dir, { stop_hook_active: false, last_assistant_message: 'x' }).stdout).decision, 'block');
});

test('[001-AC11] [001-AC2] hooks.json wires every event to the dispatcher in exec form', () => {
  const root = fileURLToPath(new URL('../../', import.meta.url));
  const { hooks } = JSON.parse(readFileSync(join(root, 'hooks/hooks.json'), 'utf8'));
  assert.deepEqual(Object.keys(hooks).sort(), ['PreToolUse', 'SessionStart', 'Stop', 'SubagentStop', 'UserPromptSubmit']);
  for (const [event, groups] of Object.entries(hooks)) {
    for (const h of groups.flatMap(g => g.hooks)) {
      assert.equal(h.command, 'node', event);
      assert.equal(h.args[1], event, event);
      assert.ok(existsSync(h.args[0].replace('${CLAUDE_PLUGIN_ROOT}', root.replace(/\/$/, ''))), `${event}: script exists`);
    }
  }
  assert.deepEqual(hooks.SessionStart[0].matcher.split('|').sort(), ['clear', 'compact', 'resume', 'startup']);
  assert.deepEqual(hooks.PreToolUse[0].matcher.split('|').sort(), ['Edit', 'MultiEdit', 'NotebookEdit', 'Write']);
});

test('[001-AC13] a proof that is a test needs an ID-named test; only test files count', () => {
  const cfg = { ...BASE_CONFIG, paths: { source: ['src/'], tests: ['src/**/*.test.*'] } };
  const dir = makeRepo({ config: cfg, base: {
    [C + 'spec.md']: spec('003', [[1, 'R-1'], [2, 'R-1']]),
    [C + 'plan.md']: plan('003', [[1, true, [1]], [2, true, [2]]], [[1, 'T1', 'test `[003-AC1] x`'], [2, 'T2', 'unit test']]),
    [C + 'evidence.md']: evidence('003', [[1, '✅', 'test'], [2, '✅', 'test']]),
    'src/booking.ts': '// covers [003-AC1] and [003-AC2] (a comment, not a test)' } });
  const p = evidenceCheck(dir, '003', loadConfig(dir).config).join('\n');
  assert.match(p, /003-AC1: no test named \[003-AC1\]/);
  assert.match(p, /003-AC2: no test named \[003-AC2\]/);
});

test('[001-AC15] block records carry feature, details and time; nothing absolute or secret', () => {
  const dir = approvedRepo();
  hook('PreToolUse', dir, E(dir, C + 'spec.md', 'THE SYSTEM SHALL y', 'z'));
  hook('PreToolUse', dir, { tool_name: 'NotebookEdit', tool_input: { notebook_path: join(dir, '.env') } });
  git(dir, 'add', '-A'); // nothing to stage, keeps the tree clean
  mkdirSync(join(dir, 'src'), { recursive: true });
  const p2 = makeRepo({ branch: WORK, base: { [C + 'plan.md']: plan('003', [[1, true, [1]], [2, false, [1]]], []) } });
  hook('Stop', p2, { stop_hook_active: false, last_assistant_message: 'done' });
  hook('Stop', p2, null); // crash: no hook_event_name … still fine
  const [frozen, nb] = log(dir);
  assert.equal(frozen.change, '003');
  assert.ok(frozen.ts);
  assert.equal(nb.detail, 'NotebookEdit .env');
  const [stopped] = log(p2);
  assert.match(stopped.detail, /T2/);
  const bad = spawnSync(process.execPath, [fileURLToPath(new URL('../../scripts/hook.mjs', import.meta.url)), 'Stop'], { input: '{oops', env: { ...process.env, CLAUDE_PROJECT_DIR: p2 }, encoding: 'utf8' });
  assert.equal(bad.status, 0);
  const err = log(p2).find(e => e.event === 'hook-error');
  assert.ok(err && !err.detail.includes(p2) && !err.detail.includes(process.env.HOME || '/nonexistent-home'), 'stack traces are made relative');
  assert.doesNotMatch(detectCorrection('wrong, use key sk-abcdefghijklmnopqrstuvwxyz0123 please').excerpt, /sk-abcdef/);
});

test('[001-AC13] test proofs are recognised in Russian and by tool name', () => {
  const dir = makeRepo({ base: {
    [C + 'spec.md']: spec('003', [[1, 'R-1'], [2, 'R-1'], [3, 'R-1'], [4, 'R-1']]),
    [C + 'plan.md']: plan('003', [[1, true, [1, 2, 3, 4]]], [[1, 'T1', 'юнит-тест'], [2, 'T1', 'e2e (Playwright)'], [3, 'T1', 'vitest'], [4, 'T1', 'browser walk']]),
    [C + 'evidence.md']: evidence('003', [[1, '✅', 'x'], [2, '✅', 'x'], [3, '✅', 'x'], [4, '✅', 'walk'] ]) } });
  const p = evidenceCheck(dir, '003', loadConfig(dir).config).join('\n');
  for (const n of [1, 2, 3]) assert.match(p, new RegExp(`003-AC${n}: no test named`));
  assert.doesNotMatch(p, /003-AC4: no test/);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeRepo, plan } from './helpers.mjs';

const EVENT = { 'pre-tool-use': 'PreToolUse', stop: 'Stop', 'subagent-stop': 'SubagentStop', 'session-start': 'SessionStart', 'user-prompt-submit': 'UserPromptSubmit' };
const hook = (name, dir, input, raw) => {
  const script = fileURLToPath(new URL('../../scripts/hook.mjs', import.meta.url));
  const r = spawnSync(process.execPath, [script, EVENT[name]], { input: raw ?? JSON.stringify({ cwd: dir, ...input }), env: { ...process.env, CLAUDE_PROJECT_DIR: dir }, encoding: 'utf8' });
  return { code: r.status, out: r.stdout, err: r.stderr };
};
const log = dir => existsSync(join(dir, '.workflow/log.jsonl'))
  ? readFileSync(join(dir, '.workflow/log.jsonl'), 'utf8').trim().split('\n').map(JSON.parse) : [];

test('[001-AC14] crashing hook fails open and logs', () => {
  const dir = makeRepo({ branch: 'main' });
  for (const name of ['pre-tool-use', 'stop', 'subagent-stop', 'session-start', 'user-prompt-submit']) {
    const r = hook(name, dir, null, '{not json');
    assert.equal(r.code, 0, name);
    assert.equal(r.out.trim(), '', name);
  }
  const errs = log(dir).filter(e => e.event === 'hook-error');
  assert.equal(errs.length, 5);
  assert.ok(errs.every(e => e.detail));
});

test('[001-AC15] each block writes a log line', () => {
  const dir = makeRepo({ branch: 'main' });
  const r = hook('pre-tool-use', dir, { hook_event_name: 'PreToolUse', tool_name: 'Write', tool_input: { file_path: join(dir, 'src/a.ts'), content: 'x' } });
  assert.equal(r.code, 0);
  const out = JSON.parse(r.out);
  assert.equal(out.hookSpecificOutput.hookEventName, 'PreToolUse');
  assert.equal(out.hookSpecificOutput.permissionDecision, 'deny');
  assert.match(out.hookSpecificOutput.permissionDecisionReason, /main/);

  const work = 'work/2026-10-18-003-x';
  const w = makeRepo({ branch: work, base: { 'changes/003-x/plan.md': plan('003', [[1, true, [1]], [2, false, [1]]], []) } });
  const s = hook('stop', w, { hook_event_name: 'Stop', stop_hook_active: false, last_assistant_message: 'done' });
  assert.equal(JSON.parse(s.out).decision, 'block');
  const sub = hook('subagent-stop', w, { hook_event_name: 'SubagentStop', stop_hook_active: false, last_assistant_message: 'done' });
  assert.equal(JSON.parse(sub.out).decision, 'block');

  assert.deepEqual(log(dir).map(e => [e.event, e.rule, e.decision]), [['PreToolUse', 'source-gate', 'deny']]);
  assert.equal(log(dir)[0].detail, 'Write src/a.ts', 'log keeps project-relative paths only (the log is committed)');
  assert.deepEqual(log(w).map(e => [e.event, e.rule, e.change]), [['Stop', 'open-tasks', '003'], ['SubagentStop', 'open-tasks', '003']]);
});

test('allowed actions print nothing; session start prints the state; no config is a no-op', () => {
  const dir = makeRepo({ branch: 'fix/typo' });
  const r = hook('pre-tool-use', dir, { hook_event_name: 'PreToolUse', tool_name: 'Write', tool_input: { file_path: join(dir, 'src/a.ts'), content: 'x' } });
  assert.equal(r.out.trim(), '');
  assert.match(hook('session-start', dir, { hook_event_name: 'SessionStart', source: 'startup' }).out, /S fix/);
  const bare = makeRepo({ config: null });
  for (const name of ['pre-tool-use', 'stop', 'session-start']) {
    const x = hook(name, bare, { hook_event_name: 'X', tool_name: 'Write', tool_input: { file_path: join(bare, 'src/a.ts') } });
    assert.equal(x.code, 0);
    assert.equal(x.out.trim(), '', name);
  }
  assert.deepEqual(log(dir), []);
  hook('stop', bare, null, '{not json');
  assert.ok(!existsSync(join(bare, '.workflow')), 'no log folder in a project without workflow.config.json');
});

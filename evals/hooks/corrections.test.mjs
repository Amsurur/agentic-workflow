import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { detectCorrection } from '../../scripts/lib/prompts.mjs';
import { makeRepo } from './helpers.mjs';

test('[001-AC16] correction phrases are detected', () => {
  for (const p of ['нет, не так, кнопка должна быть справа', 'Нет не так', 'я же говорил — без моков', 'Я же сказал на русском',
    'это не то, что я просил', "that's wrong", 'No, I said use the existing hook']) {
    assert.ok(detectCorrection(p), p);
  }
});

test('[001-AC16] ordinary messages are not corrections', () => {
  for (const p of ['нетворкинг и интеграции', 'это не только для админа', 'сделай то же самое для лидов', 'да, всё так, go',
    'wrongly named file? rename it', 'list them under Not done', 'next']) {
    assert.equal(detectCorrection(p), null, p);
  }
});

test('[001-AC16] pasted content is ignored and the excerpt is short', () => {
  const pasted = 'look at this\n<pasted_content id="a1">\nнет, не так — reviewer said\n</pasted_content id="a1">\nthanks';
  assert.equal(detectCorrection(pasted), null);
  const long = 'нет, не так ' + 'x'.repeat(1000);
  assert.ok(detectCorrection(long).excerpt.length <= 200);
});

test('[001-AC16] correction phrases logged with source auto, prompt unchanged', () => {
  const dir = makeRepo({ branch: 'main' });
  const script = fileURLToPath(new URL('../../scripts/hook.mjs', import.meta.url));
  const r = spawnSync(process.execPath, [script, 'UserPromptSubmit'], { input: JSON.stringify({ cwd: dir, hook_event_name: 'UserPromptSubmit', prompt: 'нет, не так — верни как было' }),
    env: { ...process.env, CLAUDE_PROJECT_DIR: dir }, encoding: 'utf8' });
  assert.equal(r.status, 0);
  assert.equal(r.stdout.trim(), '', 'nothing is added to or changed in the prompt');
  const [e] = readFileSync(join(dir, '.workflow/log.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
  assert.equal(e.source, 'auto');
  assert.equal(e.rule, 'correction');
  assert.match(e.detail, /не так/);
});

test('[002-AC9] auto corrections and approvals carry the active change, so the retro of that feature finds them', () => {
  const dir = makeRepo({ branch: 'work/2026-10-20-004-cancel-booking' });
  const script = fileURLToPath(new URL('../../scripts/hook.mjs', import.meta.url));
  for (const prompt of ['нет, не так — считать от начала записи', 'утверждаю']) {
    spawnSync(process.execPath, [script, 'UserPromptSubmit'], { input: JSON.stringify({ cwd: dir, session_id: 's', hook_event_name: 'UserPromptSubmit', prompt }),
      env: { ...process.env, CLAUDE_PROJECT_DIR: dir }, encoding: 'utf8' });
  }
  const lines = readFileSync(join(dir, '.workflow/log.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
  assert.deepEqual(lines.map(l => [l.rule, l.change]).sort(), [['approval', '004'], ['correction', '004']]);
});

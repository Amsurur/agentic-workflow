import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeRepo } from './helpers.mjs';

test('[002-AC11] note writes a source:note entry', () => {
  const dir = makeRepo({ branch: 'work/2026-10-20-003-online-booking' });
  const out = execFileSync(process.execPath, [fileURLToPath(new URL('../../scripts/check.mjs', import.meta.url)), 'note', 'reviewer missed the <Can> gate; key sk-abcdefghijklmnopqrstuvwxyz123456', '--dir', dir]).toString();
  assert.match(out, /noted/);
  const [e] = readFileSync(join(dir, '.workflow/log.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
  assert.equal(e.source, 'note');
  assert.equal(e.rule, 'note');
  assert.equal(e.change, '003');
  assert.match(e.detail, /missed the <Can> gate/);
  assert.doesNotMatch(e.detail, /sk-abcdef/, 'secrets redacted');
});

test('[002-AC11] note works without --dir (the way /aw:note calls it) and via stdin', () => {
  const dir = makeRepo({ branch: 'main' });
  const script = fileURLToPath(new URL('../../scripts/check.mjs', import.meta.url));
  execFileSync(process.execPath, [script, 'note', 'без флага dir'], { cwd: dir });
  execFileSync(process.execPath, [script, 'note', '--stdin'], { cwd: dir, input: 'text with "quotes", $(whoami) and `ticks` --dir /elsewhere\n' });
  const lines = readFileSync(join(dir, '.workflow/log.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
  assert.equal(lines[0].detail, 'без флага dir');
  assert.equal(lines[1].detail, 'text with "quotes", $(whoami) and `ticks` --dir /elsewhere', 'stdin text is taken literally, flags inside it are text');
});

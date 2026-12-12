import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeRepo, BASE_CONFIG } from './helpers.mjs';

const CHECK = fileURLToPath(new URL('../../scripts/check.mjs', import.meta.url));
const doctor = (dir, ...a) => spawnSync(process.execPath, [CHECK, 'doctor', '--dir', dir, ...a], { encoding: 'utf8' });
const skeleton = dir => { for (const d of ['tz/inputs', 'specs', 'changes/archive', 'docs/adr']) mkdirSync(join(dir, d), { recursive: true }); };

test('[003-AC8] doctor prints OK/FAIL/SKIP per item and skips {file} commands', () => {
  const dir = makeRepo({ config: { ...BASE_CONFIG, commands: { test: 'node -e "process.exit(0)"', lint: 'node -e "process.exit(1)"', test_one: 'node -e "process.exit(1)" {file}' } } });
  skeleton(dir);
  const r = doctor(dir);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /^OK\s+config/m);
  assert.match(r.stdout, /^OK\s+tz\/inputs/m);
  assert.match(r.stdout, /^OK\s+command test/m);
  assert.match(r.stdout, /^FAIL\s+command lint/m);
  assert.match(r.stdout, /^SKIP\s+command test_one/m);
  const j = JSON.parse(doctor(dir, '--json').stdout);
  assert.equal(j.ok, false);
  assert.deepEqual(j.items.filter(i => i.status === 'SKIP').map(i => i.item), ['command test_one']);
});

test('[003-AC8] doctor exits 0 when nothing fails; missing folders and config are FAIL', () => {
  const ok = makeRepo({ config: { ...BASE_CONFIG, commands: { test: 'node -e "0"' } } });
  skeleton(ok);
  assert.equal(doctor(ok).status, 0);
  const noFolders = makeRepo({ config: { ...BASE_CONFIG, commands: {} } });
  const r = doctor(noFolders);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /^FAIL\s+specs/m);
  const noConfig = makeRepo({ config: null });
  const rc = doctor(noConfig);
  assert.equal(rc.status, 1);
  assert.match(rc.stdout, /^FAIL\s+config/m);
  const bad = makeRepo({ config: { version: 1 } });
  assert.match(doctor(bad).stdout, /^FAIL\s+config/m);
});

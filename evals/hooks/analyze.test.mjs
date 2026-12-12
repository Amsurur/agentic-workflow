import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { analyze, evidenceCheck } from '../../scripts/lib/checks.mjs';
import { loadConfig } from '../../scripts/lib/config.mjs';
import { makeRepo, spec, plan, evidence } from './helpers.mjs';

const C = 'changes/003-online-booking/';
const cli = (name, dir, nnn) => {
  const script = fileURLToPath(new URL('../../scripts/check.mjs', import.meta.url));
  const kind = name === 'analyze' ? 'analyze' : 'evidence';
  try { return { code: 0, out: execFileSync(process.execPath, [script, kind, nnn, '--dir', dir], { stdio: 'pipe' }).toString() }; }
  catch (e) { return { code: e.status, out: e.stdout.toString() }; }
};

const goodSpec = spec('003', [[1, 'R-007'], [2, 'R-008']]);
const goodPlan = plan('003', [[1, true, [1]], [2, true, [2]]], [[1, 'T1', 'test `[003-AC1] creates booking`'], [2, 'T2', 'browser walk']]);

test('[001-AC12] analyze passes a consistent spec and plan', () => {
  const dir = makeRepo({ base: { [C + 'spec.md']: goodSpec, [C + 'plan.md']: goodPlan } });
  assert.deepEqual(analyze(dir, '003'), []);
  assert.equal(cli('analyze', dir, '003').code, 0);
});

test('[001-AC12] analyze reports gaps and exits 1', () => {
  const badSpec = spec('003', [[1, 'R-007'], [2, 'R-008'], [3, '']]);
  const badPlan = plan('003', [[1, false, [1]], [2, false, [9]]], [[1, 'T1, T7', 'test'], [5, 'T2', 'test']]).replace('· AC: 003-AC9', '· AC: 003-AC9') + '- [ ] T4 — no ac at all · files: src/x.ts\n';
  const dir = makeRepo({ base: { [C + 'spec.md']: badSpec, [C + 'plan.md']: badPlan } });
  const p = analyze(dir, '003').join('\n');
  assert.match(p, /003-AC3: no `R:` source/);
  assert.match(p, /003-AC2: no task closes it/);
  assert.match(p, /003-AC2: missing from the coverage matrix/);
  assert.match(p, /T2: unknown AC 003-AC9/);
  assert.match(p, /T4: lists no AC/);
  assert.match(p, /matrix: unknown AC 003-AC5/);
  assert.match(p, /matrix 003-AC1: unknown task T7/);
  const r = cli('analyze', dir, '003');
  assert.equal(r.code, 1);
  assert.match(r.out, /003-AC3/);
  assert.ok(analyze(makeRepo(), '003')[0].includes('changes/003-*'));
});

test('[001-AC13] evidence-check reports unproven ACs and missing tests', () => {
  const base = { [C + 'spec.md']: goodSpec, [C + 'plan.md']: goodPlan };
  const ok = makeRepo({ base: { ...base, [C + 'evidence.md']: evidence('003', [[1, '✅', 'test'], [2, '✅', 'walk 2026-10-18']]),
    'src/booking.test.ts': "it('[003-AC1] creates booking', () => {})" } });
  assert.deepEqual(evidenceCheck(ok, '003', loadConfig(ok).config), []);
  assert.equal(cli('evidence-check', ok, '003').code, 0);

  const bad = makeRepo({ base: { ...base, [C + 'evidence.md']: evidence('003', [[2, '⚠️ partly', 'no walk yet']]) } });
  const p = evidenceCheck(bad, '003', loadConfig(bad).config).join('\n');
  assert.match(p, /003-AC1: no evidence row/);
  assert.match(p, /003-AC2: not proven/);
  assert.match(p, /003-AC1: no test named \[003-AC1\]/);
  assert.doesNotMatch(p, /003-AC2: no test/, 'AC2 is proven by a walk, not a test');
  assert.equal(cli('evidence-check', bad, '003').code, 1);

  const none = makeRepo({ base });
  assert.match(evidenceCheck(none, '003', loadConfig(none).config).join('\n'), /evidence\.md is missing/);
});

test('[003-AC15] analyze reports R-IDs missing from the TZ and ignores ADR refs', () => {
  const tzText = '---\nstatus: approved\nversion: 1.0\n---\n\n## 5. Функциональные требования\n\n- R-007 [MVP] — a (D: 1)\n- R-008 [later] — b (D: 1)\n';
  const s = spec('003', [[1, 'R-007, ADR-0004, 002-AC7'], [2, 'R-099, R-008']]);
  const dir = makeRepo({ base: { [C + 'spec.md']: s, [C + 'plan.md']: goodPlan, 'tz/TZ.md': tzText } });
  const p = analyze(dir, '003');
  assert.deepEqual(p, ['003-AC2: R-099 is not in tz/TZ.md']);
  assert.match(cli('analyze', dir, '003').out, /R-099/);
  // No TZ in the project: R-IDs are not checked (they may be free text sources).
  const none = makeRepo({ base: { [C + 'spec.md']: s, [C + 'plan.md']: goodPlan } });
  assert.deepEqual(analyze(none, '003'), []);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { loadConfig, validateConfig } from '../../scripts/lib/config.mjs';
import { parseBranch } from '../../scripts/lib/branch.mjs';
import { parseFrontmatter } from '../../scripts/lib/frontmatter.mjs';
import { parseAcLines, parseTasks, parseMatrix, parseEvidence, findChangeDir } from '../../scripts/lib/artifacts.mjs';
import { toRel, matchesAny } from '../../scripts/lib/paths.mjs';
import { logEvent } from '../../scripts/lib/log.mjs';
import { makeRepo, BASE_CONFIG, spec, plan, evidence } from './helpers.mjs';

test('config: loads and validates; missing file returns null', () => {
  const dir = makeRepo();
  const { config, errors } = loadConfig(dir);
  assert.equal(config.project.name, 'fixture');
  assert.deepEqual(errors, []);
  assert.equal(loadConfig(makeRepo({ config: null })).config, null);
});

test('config: schema errors are reported', () => {
  const errors = validateConfig({ version: 2, project: { name: '', type: 'desktop' }, paths: { source: [] } });
  assert.ok(errors.some(e => e.includes('version')));
  assert.ok(errors.some(e => e.includes('project.type')));
  assert.ok(errors.some(e => e.includes('commands')));
  assert.ok(errors.some(e => e.includes('paths.source')));
});

test('config: the shipped template is valid', () => {
  const tpl = JSON.parse(readFileSync(new URL('../../templates/workflow.config.json', import.meta.url)));
  assert.deepEqual(validateConfig(tpl), []);
});

test('branch: work, fix, protected, other', () => {
  const cfg = BASE_CONFIG;
  assert.deepEqual(parseBranch('work/2026-10-18-003-online-booking', cfg), { kind: 'work', change: '003', name: 'work/2026-10-18-003-online-booking' });
  assert.equal(parseBranch('fix/typo', cfg).kind, 'fix');
  assert.equal(parseBranch('main', cfg).kind, 'protected');
  assert.equal(parseBranch('dev', cfg).kind, 'protected');
  assert.equal(parseBranch('feature/x', cfg).kind, 'other');
  assert.equal(parseBranch('work/2026-10-18-session-close', cfg).kind, 'other');
  assert.equal(parseBranch('HEAD', cfg).kind, 'detached');
});

test('frontmatter: status with inline comment and quoted values', () => {
  const fm = parseFrontmatter('---\nstatus: approved        # draft → approved\nchange: "001"\n---\n\n# body\n');
  assert.equal(fm.data.status, 'approved');
  assert.equal(fm.data.change, '001');
  assert.equal(fm.body.trim(), '# body');
  assert.equal(parseFrontmatter('# no frontmatter').data.status, undefined);
});

test('artifacts: AC lines with R refs', () => {
  const acs = parseAcLines(spec('003', [[1, 'R-007'], [2, 'R-007, R-008'], [3, '']]));
  assert.deepEqual(acs.map(a => a.id), ['003-AC1', '003-AC2', '003-AC3']);
  assert.deepEqual(acs[1].refs, ['R-007', 'R-008']);
  assert.deepEqual(acs[2].refs, []);
});

test('artifacts: tasks with done flag, ACs and files', () => {
  const tasks = parseTasks(plan('003', [[1, true, [1]], [2, false, [2, 3]]], []));
  assert.equal(tasks.length, 2);
  assert.equal(tasks[0].done, true);
  assert.deepEqual(tasks[1].acs, ['003-AC2', '003-AC3']);
  assert.deepEqual(tasks[1].files, ['src/a.ts']);
});

test('artifacts: coverage matrix and evidence tables', () => {
  const m = parseMatrix(plan('003', [], [[1, 'T1, T2', 'test `[003-AC1] x`'], [2, 'T3', 'browser walk']]));
  assert.deepEqual(m[0], { ac: '003-AC1', tasks: ['T1', 'T2'], proof: 'test `[003-AC1] x`' });
  const e = parseEvidence(evidence('003', [[1, '✅', 'test'], [2, '⚠️ partly', ''], [3, '❌', '—']]));
  assert.deepEqual(e.map(r => r.status), ['ok', 'warn', 'bad']);
});

test('artifacts: change dir lookup ignores archive', () => {
  const dir = makeRepo({ base: { 'changes/003-online-booking/spec.md': 'x', 'changes/archive/002-old/spec.md': 'x' } });
  assert.equal(findChangeDir(dir, '003'), join(dir, 'changes/003-online-booking'));
  assert.equal(findChangeDir(dir, '002'), null);
});

test('paths: relative paths and pattern matching', () => {
  assert.equal(toRel('/p', '/p/src/a.ts'), 'src/a.ts');
  assert.equal(toRel('/p', '/other/a.ts'), null);
  assert.ok(matchesAny('src/a.ts', ['src/']));
  assert.ok(!matchesAny('srcx/a.ts', ['src/']));
  assert.ok(matchesAny('.env', ['.env']));
  assert.ok(matchesAny('apps/web/.env.local', ['.env.*']));
  assert.ok(matchesAny('src/x/a.test.ts', ['src/**/*.test.*']));
  assert.ok(!matchesAny('src/x/a.ts', ['src/**/*.test.*']));
});

test('[001-AC15] log: appends JSON lines and never throws', () => {
  const dir = makeRepo();
  logEvent(dir, { event: 'PreToolUse', change: '003', rule: 'source-gate', decision: 'deny', detail: 'x' });
  logEvent(dir, { event: 'Stop', rule: 'open-tasks', decision: 'block' });
  const lines = readFileSync(join(dir, '.workflow/log.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
  assert.equal(lines.length, 2);
  assert.equal(lines[0].source, 'hook');
  assert.ok(lines[0].ts);
  assert.doesNotThrow(() => logEvent('/nonexistent/\0bad', { event: 'x' }));
  assert.ok(existsSync(join(dir, '.workflow/log.jsonl')));
});

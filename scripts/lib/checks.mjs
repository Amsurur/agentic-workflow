// Gate 3 "analyze" and gate 4 "evidence-check" (ADR-0004, ADR-0019): structure checks, no model.
import { join } from 'node:path';
import { readdirSync, statSync, readFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { loadConfig } from './config.mjs';
import { findChangeDir, readIf, parseAcLines, parseTasks, parseMatrix, parseEvidence } from './artifacts.mjs';
import { matchesAny } from './util.mjs';
import { parseTz } from './tz.mjs';

function load(projectDir, nnn) {
  const dir = findChangeDir(projectDir, nnn);
  if (!dir) return { problems: [`no changes/${nnn}-* folder`] };
  const specT = readIf(join(dir, 'spec.md'));
  const planT = readIf(join(dir, 'plan.md'));
  const problems = [];
  if (specT === null) problems.push('spec.md is missing');
  if (planT === null) problems.push('plan.md is missing');
  return { dir, specT, planT, problems };
}

/** @returns {string[]} problems; empty means consistent. */
export function analyze(projectDir, nnn) {
  const { specT, planT, problems } = load(projectDir, nnn);
  if (problems.length) return problems;
  const acs = parseAcLines(specT), tasks = parseTasks(planT), matrix = parseMatrix(planT);
  const acIds = new Set(acs.map(a => a.id)), taskIds = new Set(tasks.map(t => t.id));
  const tzText = readIf(join(projectDir, 'tz/TZ.md'));
  const tzIds = tzText === null ? null : new Set(parseTz(tzText).requirements.map(r => r.id));
  const seen = new Set();
  if (!acs.length) problems.push('spec.md has no AC lines (format: `- NNN-ACn — … · R: R-007`)');
  for (const a of acs) {
    if (seen.has(a.id)) problems.push(`${a.id}: duplicate AC id`);
    seen.add(a.id);
    if (!a.refs.length) problems.push(`${a.id}: no \`R:\` source`);
    if (tzIds) for (const r of a.refs) if (/^R-\d+$/.test(r) && !tzIds.has(r)) problems.push(`${a.id}: ${r} is not in tz/TZ.md`); // ADR / AC refs are not TZ ids
    if (!tasks.some(t => t.acs.includes(a.id))) problems.push(`${a.id}: no task closes it`);
    if (!matrix.some(m => m.ac === a.id)) problems.push(`${a.id}: missing from the coverage matrix`);
  }
  if (!tasks.length) problems.push('plan.md has no task lines (format: `- [ ] Tn — … · AC: NNN-AC1 · files: …`)');
  for (const t of tasks) {
    if (!t.acs.length) problems.push(`${t.id}: lists no AC`);
    for (const id of t.acs) if (!acIds.has(id)) problems.push(`${t.id}: unknown AC ${id}`);
  }
  for (const m of matrix) {
    if (!acIds.has(m.ac)) problems.push(`matrix: unknown AC ${m.ac}`);
    for (const t of m.tasks) if (!taskIds.has(t)) problems.push(`matrix ${m.ac}: unknown task ${t}`);
  }
  return problems;
}

const SKIP = new Set(['node_modules', '.git', 'dist', 'build', '.workflow', 'changes']);

function* walk(root, rel = '') {
  let entries;
  try { entries = readdirSync(join(root, rel), { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    if (SKIP.has(e.name)) continue;
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) yield* walk(root, r);
    else if (e.isFile()) yield r;
  }
}

/** Test IDs `[NNN-ACn]` found under paths.tests (or paths.source when tests is empty). */
export function findTestIds(projectDir, config) {
  const patterns = config.paths.tests?.length ? config.paths.tests : config.paths.source;
  const roots = patterns.map(p => p.split('*')[0].replace(/\/$/, ''));
  const ids = new Set();
  for (const root of new Set(roots)) {
    for (const rel of walk(projectDir, root)) {
      if (!matchesAny(rel, patterns)) continue;
      const abs = join(projectDir, rel);
      try {
        if (statSync(abs).size > 1_000_000) continue;
        for (const m of readFileSync(abs, 'utf8').matchAll(/\[(\d{3}-AC\d+)\]/g)) ids.add(m[1]);
      } catch { /* unreadable file: skip */ }
    }
  }
  return ids;
}

// A proof that names a test of any kind (English, Russian, or by tool) must be backed by an ID-named test.
const TEST_PROOF = /(?<!\p{L})(tests?|unit|integration|e2e|vitest|jest|playwright|cypress|pytest|xunit|mocha)(?!\p{L})|тест/iu;

/** @returns {string[]} problems; empty means every AC is proven. */
export function evidenceCheck(projectDir, nnn, config) {
  const { dir, specT, planT, problems } = load(projectDir, nnn);
  if (problems.length) return problems;
  const acs = parseAcLines(specT);
  const matrix = parseMatrix(planT);
  const evT = readIf(join(dir, 'evidence.md'));
  if (evT === null) problems.push('evidence.md is missing');
  const rows = evT ? parseEvidence(evT) : [];
  const testIds = findTestIds(projectDir, config);
  for (const a of acs) {
    const row = rows.find(r => r.ac === a.id);
    if (evT !== null && !row) problems.push(`${a.id}: no evidence row`);
    else if (row && row.status !== 'ok') problems.push(`${a.id}: not proven (${row.status === 'warn' ? '⚠️' : row.status === 'bad' ? '❌' : 'no status'}${row.evidence ? ` — ${row.evidence}` : ''})`);
    const proof = matrix.find(m => m.ac === a.id)?.proof || '';
    if (TEST_PROOF.test(proof) && !testIds.has(a.id)) {
      problems.push(`${a.id}: no test named [${a.id}] found in paths.tests`);
    }
  }
  return problems;
}

// ── doctor (ADR-0043): is the project set up and do its commands run? ─────────
export const SKELETON = ['tz/inputs', 'specs', 'changes/archive', 'docs/adr'];

/** @returns {{status:'OK'|'FAIL'|'SKIP', item:string, detail?:string}[]} */
export function doctor(projectDir, { timeoutMs = 300000 } = {}) {
  const { config, errors } = loadConfig(projectDir);
  if (!config) return [{ status: 'FAIL', item: 'config', detail: errors.length ? errors.join('; ') : 'workflow.config.json not found — run init-project' }];
  const items = [errors.length ? { status: 'FAIL', item: 'config', detail: errors.join('; ') } : { status: 'OK', item: 'config' }];
  for (const d of SKELETON) items.push(existsSync(join(projectDir, d)) ? { status: 'OK', item: d } : { status: 'FAIL', item: d, detail: 'folder missing' });
  for (const [name, cmd] of Object.entries(config.commands || {})) {
    const item = `command ${name}`;
    if (typeof cmd !== 'string' || !cmd.trim()) { items.push({ status: 'SKIP', item, detail: 'empty' }); continue; }
    if (cmd.includes('{file}')) { items.push({ status: 'SKIP', item, detail: 'template ({file})' }); continue; }
    const r = spawnSync(cmd, { cwd: projectDir, shell: true, encoding: 'utf8', timeout: timeoutMs, maxBuffer: 64 * 1024 * 1024 });
    if (r.error?.code === 'ETIMEDOUT') items.push({ status: 'FAIL', item, detail: `timed out after ${Math.round(timeoutMs / 1000)}s: ${cmd}` });
    else if (r.status === 0) items.push({ status: 'OK', item, detail: cmd });
    else {
      const tail = ((r.stderr || '') + (r.stdout || '')).trim().split('\n').slice(-3).join(' | ').slice(0, 300);
      items.push({ status: 'FAIL', item, detail: `exit ${r.status ?? r.signal}: ${cmd}${tail ? ' — ' + tail : ''}` });
    }
  }
  return items;
}

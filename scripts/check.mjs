#!/usr/bin/env node
// Structure checks, no model:
//   node scripts/check.mjs analyze  NNN [--dir <project>] [--json]   — gate 3: AC ↔ tasks ↔ coverage matrix ↔ R-IDs
//   node scripts/check.mjs evidence NNN [--dir <project>] [--json]   — gate 4: every AC proven, ID-named tests exist
//   node scripts/check.mjs doctor [--dir <project>] [--json]         — config valid, skeleton folders exist, every non-template command runs (OK/FAIL/SKIP)
//   node scripts/check.mjs tz [--for-approval] [--dir <project>] [--json] — TZ structure, R-IDs, features.md; with --for-approval assumptions and open questions are problems
//   node scripts/check.mjs note "<text>" [--dir <project>] | note --stdin  — log a user correction (ADR-0023); .workflow/ is agent-protected
// Exit 0 = OK, 1 = problems found, 2 = usage / setup error.
import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';
import { analyze, evidenceCheck, doctor } from './lib/checks.mjs';
import { checkTz } from './lib/tz.mjs';
import { loadConfig, withDefaults } from './lib/config.mjs';
import { logEvent, branchInfo } from './lib/util.mjs';
import { redact } from './lib/prompts.mjs';

const [kind, ...rest] = process.argv.slice(2);
if (kind === 'note') {
  // Text comes from stdin with --stdin (safe for any characters), otherwise from the arguments.
  const stdin = rest.includes('--stdin');
  const di = stdin ? -1 : rest.indexOf('--dir');
  const dir = resolve(di >= 0 ? rest[di + 1] : process.cwd());
  let text;
  if (stdin) { try { text = readFileSync(0, 'utf8').trim(); } catch { text = ''; } }
  else text = rest.filter((_, i) => di < 0 || (i !== di && i !== di + 1)).join(' ').trim();
  if (!text) { console.error('usage: check.mjs note "<what was wrong>" [--dir <project>]   |   check.mjs note --stdin < text'); process.exit(2); }
  const { config } = loadConfig(dir);
  const change = config ? branchInfo(dir, withDefaults(config)).change : undefined;
  logEvent(dir, { event: 'note', source: 'note', rule: 'note', change, detail: redact(text).slice(0, 500) });
  console.log(`noted${change ? ` for ${change}` : ''}: ${redact(text).slice(0, 80)}`);
  process.exit(0);
}
if (kind === 'doctor') {
  const di = rest.indexOf('--dir');
  const items = doctor(resolve(di >= 0 ? rest[di + 1] : process.cwd()));
  const ok = !items.some(i => i.status === 'FAIL');
  if (rest.includes('--json')) console.log(JSON.stringify({ check: 'doctor', ok, items }));
  else for (const i of items) console.log(`${i.status.padEnd(4)}  ${i.item}${i.detail ? ' — ' + i.detail : ''}`);
  process.exit(ok ? 0 : 1);
}
if (kind === 'tz') {
  const di = rest.indexOf('--dir');
  const r = checkTz(resolve(di >= 0 ? rest[di + 1] : process.cwd()), { forApproval: rest.includes('--for-approval') });
  if (r.missing) { console.error('tz/TZ.md not found — run `/aw:write-tz` first'); process.exit(2); }
  const ok = r.problems.length === 0;
  if (rest.includes('--json')) console.log(JSON.stringify({ check: 'tz', ok, problems: r.problems, assumptions: r.assumptions, openQuestions: r.openQuestions, section8: r.section8 }));
  else {
    console.log(ok ? 'tz: OK' : `tz: ${r.problems.length} problem(s)`);
    for (const p of r.problems) console.log('  - ' + p);
    console.log(`assumptions: ${r.assumptions} · open questions: ${r.openQuestions} · section 8: ${r.section8}`);
  }
  process.exit(ok ? 0 : 1);
}
const nnn = rest.find(a => /^\d{3}$/.test(a));
const di = rest.indexOf('--dir');
const json = rest.includes('--json');
const projectDir = resolve(di >= 0 ? rest[di + 1] : process.cwd());
if (!['analyze', 'evidence'].includes(kind) || !nnn) {
  console.error('usage: check.mjs analyze|evidence NNN | tz | doctor [--dir <project>] [--json]');
  process.exit(2);
}
let problems;
if (kind === 'analyze') {
  problems = analyze(projectDir, nnn);
} else {
  const { config, errors } = loadConfig(projectDir);
  if (!config) { console.error(errors.length ? errors.join('\n') : `workflow.config.json not found in ${projectDir}`); process.exit(2); }
  problems = evidenceCheck(projectDir, nnn, withDefaults(config));
}
if (json) console.log(JSON.stringify({ check: kind, change: nnn, ok: problems.length === 0, problems }));
else if (problems.length) { console.log(`${kind} ${nnn}: ${problems.length} problem(s)`); for (const p of problems) console.log('  - ' + p); }
else console.log(`${kind} ${nnn}: OK`);
process.exit(problems.length ? 1 : 0);

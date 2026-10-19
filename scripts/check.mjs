#!/usr/bin/env node
// Structure checks, no model:
//   node scripts/check.mjs analyze  NNN [--dir <project>] [--json]   — gate 3: AC ↔ tasks ↔ coverage matrix ↔ R-IDs
//   node scripts/check.mjs evidence NNN [--dir <project>] [--json]   — gate 4: every AC proven, ID-named tests exist
// Exit 0 = OK, 1 = problems found, 2 = usage / setup error.
import { resolve } from 'node:path';
import { analyze, evidenceCheck } from './lib/checks.mjs';
import { loadConfig, withDefaults } from './lib/config.mjs';

const [kind, ...rest] = process.argv.slice(2);
const nnn = rest.find(a => /^\d{3}$/.test(a));
const di = rest.indexOf('--dir');
const json = rest.includes('--json');
const projectDir = resolve(di >= 0 ? rest[di + 1] : process.cwd());
if (!['analyze', 'evidence'].includes(kind) || !nnn) {
  console.error('usage: check.mjs analyze|evidence NNN [--dir <project>] [--json]');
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

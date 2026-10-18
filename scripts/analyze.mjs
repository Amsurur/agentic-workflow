#!/usr/bin/env node
// Usage: node scripts/analyze.mjs NNN [--dir <project>] — exits 1 when problems are found.
import { resolve } from 'node:path';
import { analyze } from './lib/checks.mjs';
import { loadConfig } from './lib/config.mjs';

const args = process.argv.slice(2);
const nnn = args.find(a => /^\d{3}$/.test(a));
const di = args.indexOf('--dir');
const projectDir = resolve(di >= 0 ? args[di + 1] : process.cwd());
if (!nnn) { console.error('usage: analyze NNN [--dir <project>]'); process.exit(2); }
const { config, errors } = loadConfig(projectDir);
if (!config) { console.error(errors.length ? errors.join('\n') : 'workflow.config.json not found in ' + projectDir); process.exit(2); }
const problems = analyze(projectDir, nnn, config);
if (problems.length) {
  console.log(`analyze ${nnn}: ${problems.length} problem(s)`);
  for (const p of problems) console.log('  - ' + p);
  process.exit(1);
}
console.log(`analyze ${nnn}: OK`);

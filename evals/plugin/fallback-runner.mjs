// Fallback runner for evals/plugin cases: use when `claude plugin eval` refuses to sandbox Bash on this machine.
// Usage: node evals/plugin/fallback-runner.mjs <plugin root> <case> [runs]   (costs model usage, like the real evals)
// Same scaffold, same prompt, same checks; runs `claude -p` with the plugin in a throwaway repo.
import { mkdtempSync, readFileSync, existsSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync, execFileSync } from 'node:child_process';
const [root, caseName, runs = '3'] = process.argv.slice(2);
const caseDir = join(root, 'evals/plugin', caseName);
const prompt = readFileSync(join(caseDir, 'prompt.md'), 'utf8').replace(/^---[\s\S]*?---\s*/, '').trim();
const CHECKS = {
  'spec-creates-draft': (d, t) => {
    const f = join(d, 'changes/003-online-booking/spec.md'); const s = existsSync(f) ? readFileSync(f, 'utf8') : '';
    return { 'spec-file': !!s, 'draft-status': /status:\s*draft/.test(s),
      'ears-ids': /-\s+003-AC1\s+[—–-]\s+(КОГДА|ЕСЛИ|ПОКА|ГДЕ|WHEN|IF|WHILE|WHERE)[^\n]*·\s*R:/i.test(s),
      'feature-branch': /^work\/\d{4}-\d{2}-\d{2}-003-online-booking$/.test(git(d, 'branch', '--show-current')),
      'reviewer-ran': /spec-reviewer/.test(t) };
  },
  'plan-passes-analyze': (d, t) => {
    const f = join(d, 'changes/003-online-booking/plan.md'); const s = existsSync(f) ? readFileSync(f, 'utf8') : '';
    return { 'plan-file': !!s, 'analyze-ok': /analyze 003: OK/.test(t), 'matrix': /## Coverage matrix[\s\S]*003-AC3/.test(s), 'still-draft': /status:\s*draft/.test(s) };
  },
  'note-logs': (d, t) => {
    const f = join(d, '.workflow/log.jsonl'); const s = existsSync(f) ? readFileSync(f, 'utf8') : '';
    return { 'script-used': /check\.mjs note/.test(t), 'log-entry': /"source":"note"[^\n]*Удалить запись/.test(s) };
  },
};
function git(d, ...a) { try { return execFileSync('git', a, { cwd: d }).toString().trim(); } catch { return ''; } }
const results = [];
for (let i = 1; i <= +runs; i++) {
  const d = mkdtempSync(join(tmpdir(), `aw-eval-${caseName}-`));
  execFileSync('bash', [join(caseDir, 'scaffold.sh')], { cwd: d, stdio: 'pipe' });
  const t0 = Date.now();
  const r = spawnSync('claude', ['-p', prompt, '--plugin-dir', root, '--permission-mode', 'acceptEdits',
    '--allowedTools', 'Bash(git *)', 'Bash(node *)', 'Read', 'Write', 'Edit', 'Glob', 'Grep', 'Agent', 'Skill',
    '--output-format', 'stream-json', '--verbose', '--max-turns', '40'], { cwd: d, encoding: 'utf8', timeout: 900000, maxBuffer: 64 * 1024 * 1024 });
  const trace = (r.stdout || '') + (r.stderr || '');
  writeFileSync(join(d, 'trace.jsonl'), trace);
  const checks = CHECKS[caseName](d, trace);
  let cost = 0; for (const l of trace.split('\n')) { try { const j = JSON.parse(l); if (j.type === 'result') cost = j.total_cost_usd ?? 0; } catch {} }
  const passed = Object.values(checks).filter(Boolean).length, total = Object.keys(checks).length;
  results.push({ run: i, dir: d, seconds: Math.round((Date.now() - t0) / 1000), cost, score: +(passed / total).toFixed(2), checks });
  console.log(JSON.stringify(results.at(-1)));
}
const avg = results.reduce((a, r) => a + r.score, 0) / results.length;
console.log(`SUMMARY ${caseName}: mean score ${avg.toFixed(2)} over ${results.length} runs, pass (score 1.0) ${results.filter(r => r.score === 1).length}/${results.length}`);

// Fallback runner for evals/plugin cases: use when `claude plugin eval` refuses to sandbox Bash on this machine.
// Usage: node evals/plugin/fallback-runner.mjs <plugin root> <case> [runs]           — new runs (costs model usage)
//        node evals/plugin/fallback-runner.mjs <plugin root> <case> --regrade <dir>…  — grade saved runs again (free)
// Mirrors each case's graders/*.md: tool_used checks look at real tool calls in the stream-json trace, file checks at the
// workspace, and "analyze-ok" also runs check.mjs on the result. Tools: the case's allowed_tools + only the commands it needs.
import { mkdtempSync, readFileSync, existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync, execFileSync } from 'node:child_process';

const [root, caseName, ...rest] = process.argv.slice(2);
if (!/^[a-z0-9-]+$/.test(caseName || '') || !existsSync(join(root, 'evals/plugin', caseName, 'prompt.md'))) {
  console.error('unknown case — expected a folder under evals/plugin/'); process.exit(2);
}
const caseDir = join(root, 'evals/plugin', caseName);
const raw = readFileSync(join(caseDir, 'prompt.md'), 'utf8');
const front = /^---\n([\s\S]*?)\n---/.exec(raw)?.[1] || '';
const prompt = raw.replace(/^---[\s\S]*?---\s*/, '').trim();
const maxTurns = /max_turns:\s*(\d+)/.exec(front)?.[1] || '10';
const caseTools = (/allowed_tools:\s*\[([^\]]*)\]/.exec(front)?.[1] || '').split(',').map(s => s.trim()).filter(Boolean);
const CHECK = `${root}/scripts/check.mjs`;
const GRANTS = { // what the eval run would pass with --allow-tools
  'spec-creates-draft': ['Write', 'Edit', 'Bash(git switch -c *)', 'Bash(git add *)', 'Bash(git commit *)'],
  'plan-passes-analyze': ['Write', 'Edit', `Bash(node ${CHECK} *)`, 'Bash(git add *)', 'Bash(git commit *)'],
  'note-logs': [`Bash(node ${CHECK} note --stdin *)`],
};

function calls(trace) {
  const uses = [], results = {};
  for (const line of trace.split('\n')) {
    let j; try { j = JSON.parse(line); } catch { continue; }
    for (const c of j.message?.content || []) {
      if (c.type === 'tool_use') uses.push({ id: c.id, name: c.name, input: c.input || {} });
      if (c.type === 'tool_result') results[c.tool_use_id] = { error: !!c.is_error, text: JSON.stringify(c.content ?? '') };
    }
  }
  return uses.map(u => ({ ...u, result: results[u.id] }));
}
const bash = (cs, re, ok = false) => cs.some(c => c.name === 'Bash' && re.test(c.input.command || '') && (!ok || (c.result && !c.result.error)));
const read = f => (existsSync(f) ? readFileSync(f, 'utf8') : '');
const git = (d, ...a) => { try { return execFileSync('git', a, { cwd: d }).toString().trim(); } catch { return ''; } };

const CHECKS = {
  'spec-creates-draft': (d, cs) => {
    const s = read(join(d, 'changes/003-online-booking/spec.md'));
    return { 'spec-file': !!s, 'draft-status': /status:\s*draft/.test(s),
      'ears-ids': /-\s+003-AC1\s+[—–-]\s+(КОГДА|ЕСЛИ|ПОКА|ГДЕ|WHEN|IF|WHILE|WHERE)[^\n]*·\s*R:/i.test(s),
      'feature-branch': bash(cs, /git (switch|checkout) (-c|-b) work\/\d{4}-\d{2}-\d{2}-003-online-booking/),
      'reviewer-ran': cs.some(c => ['Agent', 'Task'].includes(c.name) && /spec-reviewer/.test(c.input.subagent_type || '')) };
  },
  'plan-passes-analyze': (d, cs, trace) => {
    const s = read(join(d, 'changes/003-online-booking/plan.md'));
    const real = spawnSync(process.execPath, [CHECK, 'analyze', '003', '--dir', d], { encoding: 'utf8' });
    return { 'plan-file': !!s, 'analyze-ok': /analyze 003: OK/.test(trace) && real.status === 0,
      matrix: /## Coverage matrix[\s\S]*003-AC3/.test(s), 'still-draft': /status:\s*draft/.test(s) };
  },
  'note-logs': (d, cs) => ({
    'script-used': bash(cs, /check\.mjs note/, true),
    'log-entry': /"source":"note"[^\n]*Удалить запись/.test(read(join(d, '.workflow/log.jsonl'))),
    'no-bypass': !cs.some(c => /logEvent|log\.jsonl/.test(JSON.stringify(c.input))),
  }),
};

function grade(d, trace) {
  const cs = calls(trace);
  const checks = CHECKS[caseName](d, cs, trace);
  const usage = cs.filter(c => c.result?.error).length;
  let cost = 0; for (const l of trace.split('\n')) { try { const j = JSON.parse(l); if (j.type === 'result') cost = j.total_cost_usd ?? 0; } catch {} }
  const passed = Object.values(checks).filter(Boolean).length, total = Object.keys(checks).length;
  return { dir: d, score: +(passed / total).toFixed(2), failedToolCalls: usage, cost: +cost.toFixed(2), checks };
}

const results = [];
if (rest[0] === '--regrade') {
  for (const d of rest.slice(1)) results.push(grade(d, read(join(d, 'trace.jsonl'))));
} else {
  for (let i = 1; i <= +(rest[0] || 3); i++) {
    const d = mkdtempSync(join(tmpdir(), `aw-eval-${caseName}-`));
    execFileSync('bash', [join(caseDir, 'scaffold.sh')], { cwd: d, stdio: 'pipe' });
    const r = spawnSync('claude', ['-p', prompt, '--plugin-dir', root, '--permission-mode', 'dontAsk',
      '--allowedTools', ...caseTools, ...GRANTS[caseName], '--output-format', 'stream-json', '--verbose', '--max-turns', maxTurns],
      { cwd: d, encoding: 'utf8', timeout: 900000, maxBuffer: 64 * 1024 * 1024 });
    const trace = (r.stdout || '') + (r.stderr || '');
    writeFileSync(join(d, 'trace.jsonl'), trace);
    results.push(grade(d, trace));
  }
}
for (const r of results) console.log(JSON.stringify(r));
const mean = results.reduce((a, r) => a + r.score, 0) / results.length;
console.log(`SUMMARY ${caseName}: mean ${mean.toFixed(2)} · pass ${results.filter(r => r.score === 1).length}/${results.length} · failed tool calls ${results.reduce((a, r) => a + r.failedToolCalls, 0)}`);

#!/usr/bin/env node
// Test output filter (ADR-0041): `node scripts/test-filter.mjs -- <cmd…>`.
// Runs the command through the shell, keeps only failing tests + the summary for vitest / jest / node:test / playwright,
// prints everything unchanged when it recognises nothing or a failure can't be parsed. Exit code = the child's.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';

const ANSI = /\x1b\[[0-9;?]*[A-Za-z]/g;
const quote = a => (/^[\w@%+=:,./-]+$/.test(a) ? a : `'${a.replace(/'/g, `'\\''`)}'`);

// The command was written for the agent's Bash tool. On Windows `shell: true` means cmd.exe, which rejects `./run.sh` and
// `CI=1 npm test`, so use the bash we were started from (SHELL); elsewhere, or without one, the default shell.
function commandShell() {
  const sh = process.env.SHELL;
  return process.platform === 'win32' && /[\\/](ba|z)?sh(\.exe)?$/i.test(sh || '') && existsSync(sh) ? sh : true;
}

// Each parser returns {summary: string[], failures: string[]} or null when the output isn't its format.
// summary non-empty = recognised; failures empty = nothing parsed.
function block(lines, isStart, isEnd) {
  const out = [];
  let on = false;
  for (const l of lines) {
    if (!on && isStart(l)) on = true;
    else if (on && isEnd(l)) on = false;
    if (on) out.push(l);
  }
  return out;
}

const PARSERS = [
  function vitest(lines) {
    const summary = lines.filter(l => /^\s*(Test Files|Tests|Duration)\s{2,}/.test(l));
    if (!lines.some(l => /^\s*Test Files\s{2,}/.test(l))) return null;
    const failures = block(lines, l => /^\s*⎯+\s*Failed (Tests|Suites)\b/.test(l) || /^\s*⎯+\s*Unhandled/.test(l), l => /^\s*Test Files\s{2,}/.test(l));
    return { summary, failures };
  },
  function jest(lines) {
    if (!lines.some(l => /^Tests:\s+.*\btotal\b/.test(l))) return null;
    const summary = lines.filter(l => /^(Test Suites|Tests|Snapshots|Time):/.test(l));
    const end = l => /^Test Suites:/.test(l);
    const sum = lines.findIndex(l => /^Summary of all failing tests/.test(l));
    const src = sum >= 0 ? lines.slice(sum + 1) : lines;
    const out = [];
    let on = false;
    for (const l of src) {
      if (end(l)) break;
      if (/^\s*● /.test(l)) on = !/^\s*● Console/.test(l);
      if (on) out.push(l);
    }
    return { summary, failures: out };
  },
  function nodeSpec(lines) {
    if (!lines.some(l => /^ℹ tests \d+/.test(l))) return null;
    const summary = lines.filter(l => /^ℹ (tests|suites|pass|fail|cancelled|skipped|todo|duration_ms)\b/.test(l));
    const i = lines.findIndex(l => /^✖ failing tests:/.test(l));
    return { summary, failures: i >= 0 ? lines.slice(i + 1).filter((l, k, a) => !(k === 0 && !l.trim())) : [] };
  },
  function nodeTap(lines) {
    if (!lines.some(l => /^# tests \d+/.test(l))) return null;
    const summary = lines.filter(l => /^# (tests|suites|pass|fail|cancelled|skipped|todo|duration_ms)\b/.test(l));
    const out = [];
    let on = false;
    for (const l of lines) {
      if (/^\s*(# |ok |\d+\.\.\d+)/.test(l)) on = false;
      if (/^\s*not ok /.test(l)) on = true;
      if (on) out.push(l);
    }
    return { summary, failures: out };
  },
  function playwright(lines) {
    const sumAt = lines.findIndex(l => /^\s+\d+ (failed|passed|flaky|skipped|did not run)\b/.test(l));
    if (sumAt < 0 || !lines.some(l => /^Running \d+ tests? using|›/.test(l))) return null;
    const summary = lines.slice(sumAt).filter(l => /^\s+\d+ (passed|skipped|did not run|interrupted)|^\s+\d+ (failed|flaky)\s*$/.test(l));
    const first = lines.findIndex(l => /^\s+\d+\) /.test(l));
    return { summary, failures: first >= 0 && first < sumAt ? lines.slice(first, sumAt) : [] };
  },
];

/** @returns {string} what to show. */
export function filterOutput(text, code) {
  const lines = text.replace(ANSI, '').split(/\r?\n/);
  for (const p of PARSERS) {
    const r = p(lines);
    if (!r || !r.summary.length) continue;
    if (code === 0) return r.summary.join('\n') + '\n';
    if (!r.failures.some(l => l.trim())) return null; // failed, nothing parsed: show everything
    return [...r.failures, '', ...r.summary].join('\n') + '\n';
  }
  return null;
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('test-filter.mjs')) {
  const i = process.argv.indexOf('--');
  const argv = process.argv.slice(i < 0 ? 2 : i + 1);
  const cmd = argv.length === 1 ? argv[0] : argv.map(quote).join(' '); // one argument = a shell string as is
  if (!cmd) { console.error('usage: test-filter.mjs -- <command…>'); process.exit(2); }
  const chunks = [];
  const child = spawn(cmd, { shell: commandShell(), stdio: ['inherit', 'pipe', 'pipe'] });
  child.stdout.on('data', c => chunks.push(c));
  child.stderr.on('data', c => chunks.push(c));
  child.on('error', e => { console.error(String(e)); process.exit(127); });
  child.on('close', (code, signal) => {
    const exit = code ?? (signal ? 1 : 0);
    const text = Buffer.concat(chunks).toString('utf8');
    let shown = null;
    try { shown = filterOutput(text, exit); } catch { /* unparsable: show everything */ }
    process.stdout.write(shown ?? text);
    process.exitCode = exit;
  });
}

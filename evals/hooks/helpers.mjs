// Test helpers: throwaway git repositories that look like a project using the plugin.
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { execFileSync } from 'node:child_process';

export const BASE_CONFIG = {
  version: 1,
  project: { name: 'fixture', type: 'web', ui_language: 'ru' },
  commands: { test: 'npm test' },
  paths: { source: ['src/'], tests: ['src/', 'e2e/'], protected: ['.env', '.env.*', 'dist/'] },
  branches: { base: 'main', protected: ['dev', 'main'] },
};

// Isolate fixtures from the developer's git setup (signing, hooks, inherited GIT_DIR …).
const cleanEnv = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
export const git = (dir, ...args) => execFileSync('git', ['-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', ...args], { cwd: dir, stdio: 'pipe', env: cleanEnv }).toString().trim();

export function writeFiles(dir, files) {
  for (const [rel, content] of Object.entries(files)) {
    const abs = join(dir, rel);
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, content);
  }
}

/** Create a repo on `main` with `base` files committed, then switch to `branch` and write `files` (uncommitted). */
export function makeRepo({ branch = 'main', base = {}, files = {}, config = BASE_CONFIG, commitFiles = false, gitInit = true, unborn = false } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'aw-fixture-'));
  if (!gitInit || unborn) {
    if (unborn) git(dir, 'init', '-q', '-b', branch);
    writeFiles(dir, { ...(config ? { 'workflow.config.json': JSON.stringify(config, null, 2) } : {}), ...base, ...files });
    return dir;
  }
  git(dir, 'init', '-q', '-b', 'main');
  git(dir, 'config', 'user.email', 'test@example.com');
  git(dir, 'config', 'user.name', 'test');
  writeFiles(dir, { 'README.md': '# fixture\n', ...(config ? { 'workflow.config.json': JSON.stringify(config, null, 2) } : {}), ...base });
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', 'base');
  if (branch !== 'main') git(dir, 'checkout', '-q', '-b', branch);
  writeFiles(dir, files);
  if (commitFiles && Object.keys(files).length) { git(dir, 'add', '-A'); git(dir, 'commit', '-q', '-m', 'work'); }
  return dir;
}

export function spec(nnn, acs, status = 'approved') {
  return `---\nstatus: ${status}\nsize: M\n---\n\n# ${nnn} — fixture\n\n## Acceptance criteria\n` +
    acs.map(([n, r]) => `- ${nnn}-AC${n} — WHEN x, THE SYSTEM SHALL y.${r ? ` · R: ${r}` : ''}`).join('\n') +
    `\n\n## Must NOT\n- nothing\n\n## Log\n- created\n`;
}

export function plan(nnn, tasks, matrix, status = 'approved') {
  return `---\nstatus: ${status}\nchange: "${nnn}"\n---\n\n# ${nnn} — Plan\n\n## Tasks\n` +
    tasks.map(([n, done, acs, text = 'do it']) => `- [${done ? 'x' : ' '}] T${n} — ${text} · AC: ${acs.map(a => `${nnn}-AC${a}`).join(', ')} · files: src/a.ts`).join('\n') +
    `\n\n## Coverage matrix\n| AC | Task | Proven by |\n|---|---|---|\n` +
    matrix.map(([a, t, p]) => `| ${nnn}-AC${a} | ${t} | ${p} |`).join('\n') + `\n\n## Log\n- created\n`;
}

export function evidence(nnn, rows) {
  return `---\nstatus: draft\n---\n\n## Evidence\n| AC | Status | Evidence |\n|---|---|---|\n` +
    rows.map(([a, s, e]) => `| ${nnn}-AC${a} | ${s} | ${e} |`).join('\n') + '\n';
}

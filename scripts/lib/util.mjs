// Small shared helpers: branch → change, frontmatter, paths, git, event log. Zero dependencies.
import { relative, isAbsolute, resolve, sep, join, dirname, basename } from 'node:path';
import { execFileSync } from 'node:child_process';
import { appendFileSync, mkdirSync, realpathSync } from 'node:fs';

// ── branch (ADR-0013) ────────────────────────────────────────────────────────
const WORK = /^work\/\d{4}-\d{2}-\d{2}-(\d{3})-\S+$/;

/** @returns {{kind:'work'|'fix'|'protected'|'other'|'detached'|'nogit', change?:string, name:string}} */
export function parseBranch(name, config) {
  if (name === null || name === undefined) return { kind: 'nogit', name: '' };
  if (!name || name === 'HEAD') return { kind: 'detached', name: 'HEAD' };
  const m = WORK.exec(name);
  if (m) return { kind: 'work', change: m[1], name };
  if (name.startsWith('fix/')) return { kind: 'fix', name };
  if ((config?.branches?.protected || ['dev', 'main']).includes(name)) return { kind: 'protected', name };
  return { kind: 'other', name };
}

// ── frontmatter ─────────────────────────────────────────────────────────────
export const FROZEN = ['approved', 'in-progress', 'review', 'done'];

export function parseFrontmatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text || '');
  if (!m) return { data: {}, body: text || '', raw: '' };
  const data = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = /^([A-Za-z_][\w-]*):\s*(.*)$/.exec(line);
    if (!kv) continue;
    let v = kv[2].replace(/\s+#.*$/, '').trim();
    if (/^(["']).*\1$/.test(v)) v = v.slice(1, -1);
    data[kv[1]] = v;
  }
  return { data, body: text.slice(m[0].length), raw: m[0] };
}

// ── paths ───────────────────────────────────────────────────────────────────
// Path helpers. Patterns: "dir/" = prefix from the project root; "name" (no slash) = that file name at any depth;
// globs: "*" within a segment, "**" across segments.
// Real path of the longest existing prefix, plus the not-yet-existing rest (resolves symlinks like lib -> src,
// and /var vs /private/var on macOS).
function realish(p) {
  const rest = [];
  let cur = p;
  for (;;) {
    try { return join(realpathSync.native(cur), ...rest); }
    catch {
      const parent = dirname(cur);
      if (parent === cur) return p;
      rest.unshift(basename(cur));
      cur = parent;
    }
  }
}

const inside = rel => rel && !rel.startsWith('..') && !isAbsolute(rel);

export function toRel(projectDir, file) {
  if (!file) return null;
  const abs = isAbsolute(file) ? file : resolve(projectDir, file);
  let rel = relative(realish(projectDir), realish(abs));
  if (!inside(rel)) rel = relative(projectDir, abs);
  return inside(rel) ? rel.split(sep).join('/') : null;
}

const globRe = p => new RegExp('^' + p.split('**').map(s => s.split('*').map(x => x.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*')).join('.*') + '$');

// Case-insensitive: macOS and Windows file systems are, so `SRC/` *is* `src/` there.
export function matches(relIn, patternIn) {
  const rel = relIn.toLowerCase(), pattern = patternIn.toLowerCase();
  if (pattern.endsWith('/')) return rel.startsWith(pattern);
  if (!pattern.includes('/')) {
    const base = rel.split('/').pop();
    return pattern.includes('*') ? globRe(pattern).test(base) : base === pattern;
  }
  return pattern.includes('*') ? globRe(pattern).test(rel) : rel === pattern;
}

export const matchesAny = (rel, patterns = []) => patterns.some(p => matches(rel, p));

// ── git ─────────────────────────────────────────────────────────────────────
// Git helpers. All return safe defaults when git is missing or the dir is not a repository.

const run = (cwd, args) => {
  try { return execFileSync('git', args, { cwd, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); }
  catch { return null; }
};

/** Branch name; 'HEAD' when detached; the unborn branch name in a repo with no commits; null without git. */
export const currentBranch = cwd => run(cwd, ['rev-parse', '--abbrev-ref', 'HEAD']) ?? run(cwd, ['symbolic-ref', '--short', 'HEAD']);

/** Files changed on this branch vs base (committed since merge-base) plus uncommitted and untracked ones. */
export function changedFiles(cwd, base = 'main') {
  const files = new Set();
  const ref = [base, `origin/${base}`].find(r => run(cwd, ['rev-parse', '--verify', '--quiet', r]) !== null);
  if (ref) {
    const mb = run(cwd, ['merge-base', ref, 'HEAD']);
    if (mb) for (const f of (run(cwd, ['diff', '--name-only', mb, 'HEAD']) || '').split('\n')) if (f) files.add(f);
  }
  for (const line of (run(cwd, ['status', '--porcelain', '--untracked-files=all']) || '').split('\n')) {
    if (!line) continue;
    const f = line.slice(3).split(' -> ').pop();
    if (f) files.add(f.replace(/^"|"$/g, ''));
  }
  return [...files];
}

// ── event log (ADR-0016) ────────────────────────────────────────────────────
// Append-only event log (ADR-0016). Never throws: logging must not break a hook.

export function logEvent(projectDir, entry) {
  try {
    const dir = join(projectDir, '.workflow');
    mkdirSync(dir, { recursive: true });
    const line = { ts: new Date().toISOString(), source: 'hook', ...entry };
    appendFileSync(join(dir, 'log.jsonl'), JSON.stringify(line) + '\n');
  } catch { /* fail silent by design */ }
}

// ── branch of a project ──────────────────────────────────────────────────────
export function branchInfo(projectDir, config) {
  return parseBranch(currentBranch(projectDir), config);
}

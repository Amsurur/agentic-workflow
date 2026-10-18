// Git helpers. All return safe defaults when git is missing or the dir is not a repository.
import { execFileSync } from 'node:child_process';

const run = (cwd, args) => {
  try { return execFileSync('git', args, { cwd, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); }
  catch { return null; }
};

export const currentBranch = cwd => run(cwd, ['rev-parse', '--abbrev-ref', 'HEAD']);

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

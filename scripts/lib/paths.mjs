// Path helpers. Patterns: "dir/" = prefix from the project root; "name" (no slash) = that file name at any depth;
// globs: "*" within a segment, "**" across segments.
import { relative, isAbsolute, resolve, sep } from 'node:path';

export function toRel(projectDir, file) {
  if (!file) return null;
  const abs = isAbsolute(file) ? file : resolve(projectDir, file);
  const rel = relative(projectDir, abs);
  if (!rel || rel.startsWith('..') || isAbsolute(rel)) return null;
  return rel.split(sep).join('/');
}

const globRe = p => new RegExp('^' + p.split('**').map(s => s.split('*').map(x => x.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*')).join('.*') + '$');

export function matches(rel, pattern) {
  if (pattern.endsWith('/')) return rel.startsWith(pattern);
  if (!pattern.includes('/')) {
    const base = rel.split('/').pop();
    return pattern.includes('*') ? globRe(pattern).test(base) : base === pattern;
  }
  return pattern.includes('*') ? globRe(pattern).test(rel) : rel === pattern;
}

export const matchesAny = (rel, patterns = []) => patterns.some(p => matches(rel, p));

// Branch name → active change (ADR-0013).
const WORK = /^work\/\d{4}-\d{2}-\d{2}-(\d{3})-[\w.-]+$/;

/** @returns {{kind:'work'|'fix'|'protected'|'other'|'detached', change?:string, name:string}} */
export function parseBranch(name, config) {
  if (!name || name === 'HEAD') return { kind: 'detached', name: name || '' };
  const m = WORK.exec(name);
  if (m) return { kind: 'work', change: m[1], name };
  if (name.startsWith('fix/')) return { kind: 'fix', name };
  if ((config?.branches?.protected || ['dev', 'main']).includes(name)) return { kind: 'protected', name };
  return { kind: 'other', name };
}

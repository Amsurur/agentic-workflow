// Parsers for the machine-readable parts of spec.md, plan.md and evidence.md (formats: changes/001-plugin-core/plan.md → Contracts).
import { readdirSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const AC_LINE = /^\s*-\s+(\d{3}-AC\d+)\s+[—–-]\s+(.*)$/;
const TASK_LINE = /^\s*-\s+\[( |x|X)\]\s+(T\d+)\s+[—–-]\s+(.*)$/;

export function parseAcLines(text) {
  const out = [];
  for (const line of (text || '').split(/\r?\n/)) {
    const m = AC_LINE.exec(line);
    if (!m) continue;
    const [body, refPart] = m[2].split(/\s+·\s+R:\s*/);
    out.push({ id: m[1], text: body.trim(), refs: refPart ? refPart.split(',').map(s => s.trim()).filter(Boolean) : [] });
  }
  return out;
}

export function parseTasks(text) {
  const out = [];
  for (const line of (text || '').split(/\r?\n/)) {
    const m = TASK_LINE.exec(line);
    if (!m) continue;
    const parts = m[3].split(/\s+·\s+/);
    const field = name => {
      const p = parts.find(x => x.startsWith(name + ':'));
      return p ? p.slice(name.length + 1).split(',').map(s => s.trim()).filter(Boolean) : [];
    };
    out.push({ id: m[2], done: m[1] !== ' ', text: parts[0].trim(), acs: field('AC'), files: field('files') });
  }
  return out;
}

/** First markdown table after the `## <heading>` line. Returns rows as arrays of trimmed cells (header excluded). */
export function tableUnder(text, heading) {
  const lines = (text || '').split(/\r?\n/);
  let i = lines.findIndex(l => l.trim().toLowerCase() === `## ${heading}`.toLowerCase());
  if (i < 0) return [];
  const rows = [];
  for (i++; i < lines.length; i++) {
    const l = lines[i].trim();
    if (l.startsWith('## ')) break;
    if (!l.startsWith('|')) { if (rows.length) break; continue; }
    rows.push(l.replace(/^\||\|$/g, '').split('|').map(c => c.trim()));
  }
  return rows.slice(2); // header + separator
}

export function parseMatrix(text) {
  return tableUnder(text, 'Coverage matrix')
    .filter(r => /^\d{3}-AC\d+$/.test(r[0]))
    .map(([ac, t = '', proof = '']) => ({ ac, tasks: t.split(',').map(s => s.trim()).filter(Boolean), proof }));
}

export function parseEvidence(text) {
  return tableUnder(text, 'Evidence')
    .filter(r => /^\d{3}-AC\d+$/.test(r[0]))
    .map(([ac, s = '', ev = '']) => ({
      ac,
      status: s.startsWith('✅') ? 'ok' : s.startsWith('⚠') ? 'warn' : s.startsWith('❌') ? 'bad' : 'unknown',
      evidence: ev,
    }));
}

/** changes/NNN-* folder (never changes/archive/). */
export function findChangeDir(projectDir, nnn) {
  const root = join(projectDir, 'changes');
  if (!existsSync(root)) return null;
  const hit = readdirSync(root, { withFileTypes: true }).find(d => d.isDirectory() && d.name.startsWith(`${nnn}-`));
  return hit ? join(root, hit.name) : null;
}

export function readIf(path) {
  try { return existsSync(path) ? readFileSync(path, 'utf8') : null; } catch { return null; }
}

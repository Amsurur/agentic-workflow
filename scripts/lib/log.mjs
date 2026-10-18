// Append-only event log (ADR-0016). Never throws: logging must not break a hook.
import { appendFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

export function logEvent(projectDir, entry) {
  try {
    const dir = join(projectDir, '.workflow');
    mkdirSync(dir, { recursive: true });
    const line = { ts: new Date().toISOString(), source: 'hook', ...entry };
    appendFileSync(join(dir, 'log.jsonl'), JSON.stringify(line) + '\n');
  } catch { /* fail silent by design */ }
}

// Hook runner: stdin JSON → handler → stdout. Fails open (ADR-0014): any crash is logged and the action proceeds.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { loadConfig, CONFIG_FILE } from './config.mjs';
import { logEvent } from './log.mjs';

const readStdin = () => new Promise(res => {
  let data = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', c => (data += c));
  process.stdin.on('end', () => res(data));
  process.stdin.on('error', () => res(data));
});

/**
 * @param {string} event hook event name, used for logging
 * @param {(input, ctx) => ({ stdout?: string, log?: object } | null)} handler
 */
export async function runHook(event, handler) {
  let projectDir = process.env.CLAUDE_PROJECT_DIR || process.cwd();
  try {
    const raw = await readStdin();
    const input = JSON.parse(raw || '{}');
    projectDir = process.env.CLAUDE_PROJECT_DIR || input.cwd || projectDir;
    const { config, errors } = loadConfig(projectDir);
    if (!config && !errors.length) return finish(); // project not initialised: plugin stays silent
    const result = handler(input, { projectDir, config, errors }) || {};
    if (result.log) logEvent(projectDir, { event, ...result.log });
    if (result.stdout) process.stdout.write(result.stdout);
  } catch (e) {
    // Only projects that use the workflow get a log; a crash elsewhere stays invisible and harmless.
    if (existsSync(join(projectDir, CONFIG_FILE))) logEvent(projectDir, { event: 'hook-error', hook: event, decision: 'allow', detail: String(e?.stack || e).slice(0, 500) });
  }
  finish();
}

function finish() { process.exitCode = 0; }

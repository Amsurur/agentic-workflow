// Reads and checks workflow.config.json (ADR-0007, ADR-0038). Zero dependencies.
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

export const CONFIG_FILE = 'workflow.config.json';
const TYPES = ['web', 'backend', 'mobile', 'monorepo'];
const METHODS = ['browser', 'api', 'simulator', 'none'];
const SCREENSHOTS = ['playwright', 'none'];

/** @returns {{config: object|null, errors: string[]}} config is null when the project has no config file. */
export function loadConfig(projectDir) {
  const file = join(projectDir, CONFIG_FILE);
  if (!existsSync(file)) return { config: null, errors: [] };
  let config;
  try { config = JSON.parse(readFileSync(file, 'utf8')); }
  catch (e) { return { config: null, errors: [`${CONFIG_FILE}: invalid JSON — ${e.message}`] }; }
  return { config: withDefaults(config), errors: validateConfig(config) };
}

export function withDefaults(c) {
  return {
    ...c,
    paths: { source: [], tests: [], protected: [], generated: [], ...(c.paths || {}) },
    branches: { base: 'main', protected: ['dev', 'main'], ...(c.branches || {}) },
  };
}

const isStrArr = v => Array.isArray(v) && v.every(x => typeof x === 'string');

/** Checks the subset of schemas/workflow.config.schema.json that hooks rely on. */
export function validateConfig(c) {
  const e = [];
  if (!c || typeof c !== 'object') return ['config: must be an object'];
  if (c.version !== 1) e.push('version: must be 1');
  const p = c.project;
  if (!p || typeof p !== 'object') e.push('project: required');
  else {
    if (typeof p.name !== 'string' || !p.name) e.push('project.name: required');
    if (!TYPES.includes(p.type)) e.push(`project.type: one of ${TYPES.join(', ')}`);
    if (typeof p.ui_language !== 'string' || p.ui_language.length < 2) e.push('project.ui_language: required');
  }
  if (!c.commands || typeof c.commands !== 'object') e.push('commands: required');
  if (c.verify?.method && !METHODS.includes(c.verify.method)) e.push(`verify.method: one of ${METHODS.join(', ')}`);
  if (c.verify?.screenshots !== undefined && !SCREENSHOTS.includes(c.verify.screenshots)) e.push(`verify.screenshots: one of ${SCREENSHOTS.join(', ')}`);
  if (!c.paths || typeof c.paths !== 'object') e.push('paths: required');
  else {
    if (!isStrArr(c.paths.source) || c.paths.source.length === 0) e.push('paths.source: at least one path');
    for (const k of ['tests', 'protected', 'generated']) if (c.paths[k] !== undefined && !isStrArr(c.paths[k])) e.push(`paths.${k}: array of strings`);
  }
  if (c.branches?.protected !== undefined && !isStrArr(c.branches.protected)) e.push('branches.protected: array of strings');
  return e;
}

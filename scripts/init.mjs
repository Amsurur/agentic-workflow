#!/usr/bin/env node
// Project skeleton for a new project (003). Never overwrites: creates what is missing, merges .gitignore / settings / .mcp.json, skips the rest.
//   node scripts/init.mjs --profile web --name <n> --ui <lang> --base <branch> [--tz client <path>|none] [--mcp browser,figma|none]
//                         [--screenshots playwright|none] [--dir <project>] [--json]
// Missing values are read from an existing workflow.config.json. Never installs anything: it only prints next steps.
import { resolve, join, dirname, basename } from 'node:path';
import { readFileSync, writeFileSync, existsSync, mkdirSync, copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadConfig, validateConfig, CONFIG_FILE } from './lib/config.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const readJson = f => JSON.parse(readFileSync(f, 'utf8'));
const die = msg => { console.error(`init: ${msg}`); process.exit(2); };

// ── args ─────────────────────────────────────────────────────────────────────
const argv = process.argv.slice(2);
const flag = n => { const i = argv.indexOf(`--${n}`); return i >= 0 ? argv[i + 1] : undefined; };
const json = argv.includes('--json');
const dir = resolve(flag('dir') || process.cwd());
const tzMode = flag('tz');
const tzPath = tzMode === 'client' ? argv[argv.indexOf('--tz') + 2] : undefined;
const mcpNames = (flag('mcp') || '').split(',').map(s => s.trim()).filter(s => s && s !== 'none'); // `--mcp none` = no servers
const shots = flag('screenshots');
if (shots !== undefined && !['playwright', 'none'].includes(shots)) die('--screenshots: playwright | none');
if (tzMode !== undefined && !['client', 'none'].includes(tzMode)) die('--tz: client <path> | none');
if (tzMode === 'client' && (!tzPath || tzPath.startsWith('--') || !existsSync(tzPath))) die(`--tz client: file not found${tzPath ? ': ' + tzPath : ''}`);

const existing = loadConfig(dir);
if (existing.errors.length && !existing.config) die(existing.errors.join('; '));
const profileName = flag('profile') || existing.config?.project?.type || 'web';
if (profileName !== 'web') die(`profile "${profileName}": not available yet — only "web"`);
const profile = readJson(join(ROOT, 'profiles', profileName, 'profile.json'));
const unknown = mcpNames.filter(n => !profile.mcp[n]);
if (unknown.length) die(`--mcp: unknown server(s) ${unknown.join(', ')} (known: ${Object.keys(profile.mcp).join(', ')})`);

const result = { created: [], merged: [], skipped: [], next: [] };
const abs = rel => join(dir, rel);
const ensureDir = rel => mkdirSync(dirname(abs(rel)), { recursive: true });

/** Write a file only if absent. */
function create(rel, content) {
  if (existsSync(abs(rel))) { result.skipped.push(rel); return false; }
  ensureDir(rel); writeFileSync(abs(rel), content); result.created.push(rel); return true;
}

/** Recursively add keys missing in `target`; returns true when something was added. Arrays and existing values stay. */
function addMissing(target, src) {
  let changed = false;
  for (const [k, v] of Object.entries(src)) {
    if (!(k in target)) { target[k] = v; changed = true; }
    else if (v && typeof v === 'object' && !Array.isArray(v) && target[k] && typeof target[k] === 'object' && !Array.isArray(target[k])) changed = addMissing(target[k], v) || changed;
  }
  return changed;
}

function mergeJson(rel, src) {
  if (!existsSync(abs(rel))) { create(rel, JSON.stringify(src, null, 2) + '\n'); return; }
  let cur;
  try { cur = readJson(abs(rel)); } catch { result.skipped.push(rel); return; }
  if (addMissing(cur, src)) { writeFileSync(abs(rel), JSON.stringify(cur, null, 2) + '\n'); result.merged.push(rel); }
  else result.skipped.push(rel);
}

// ── package manager and scripts ──────────────────────────────────────────────
const pkgFile = abs('package.json');
const pkg = existsSync(pkgFile) ? (() => { try { return readJson(pkgFile); } catch { return null; } })() : null;
const pm = existsSync(abs('pnpm-lock.yaml')) ? 'pnpm' : existsSync(abs('yarn.lock')) ? 'yarn' : (existsSync(abs('bun.lockb')) || existsSync(abs('bun.lock'))) ? 'bun' : 'npm';
const run = s => `${pm} run ${s}`;
const exec = { npm: 'npx', pnpm: 'pnpm exec', yarn: 'yarn', bun: 'bunx' }[pm];
const deps = { ...pkg?.dependencies, ...pkg?.devDependencies };

function buildCommands() {
  const commands = {};
  const missing = [];
  for (const [cmd, script] of Object.entries(profile.scripts)) {
    if (pkg?.scripts?.[script]) commands[cmd] = run(script); else missing.push(script);
  }
  const runner = Object.keys(profile.test_runners).find(r => deps[r]);
  if (commands.test && runner) commands.test_one = `${exec} ${profile.test_runners[runner]}`;
  const order = ['typecheck', 'lint', 'test', 'test_one', 'build'];
  return { commands: Object.fromEntries(order.filter(k => commands[k]).map(k => [k, commands[k]])), missing };
}

function buildConfig() {
  const { commands, missing } = buildCommands();
  const base = readJson(join(ROOT, 'templates', 'workflow.config.json'));
  const devScript = profile.dev_scripts.find(s => pkg?.scripts?.[s]);
  const verify = { ...profile.config.verify };
  if (devScript) verify.dev_server = run(devScript);
  verify.url = profile.default_urls[deps.vite ? 'vite' : 'default'];
  if (shots) verify.screenshots = shots;
  const cfg = {
    $schema: base.$schema, version: 1,
    project: { name: flag('name') || basename(dir), type: profile.name, ui_language: flag('ui') || 'ru' },
    commands, verify,
    paths: structuredClone(profile.config.paths),
    branches: { base: flag('base') || 'main', protected: [...new Set([flag('base') || 'main', 'main'])] },
    quality: profile.config.quality, packages: profile.config.packages,
  };
  return { cfg, missing };
}

// ── steps ────────────────────────────────────────────────────────────────────
let config = existing.config;
if (config) {
  result.skipped.push(CONFIG_FILE);
  const e = validateConfig(config);
  if (e.length) result.next.push(`${CONFIG_FILE} has problems: ${e.join('; ')}`);
} else {
  const { cfg, missing } = buildConfig();
  create(CONFIG_FILE, JSON.stringify(cfg, null, 2) + '\n');
  config = cfg;
  if (!pkg) result.next.push(`No package.json yet: add scripts ${profile.scripts && Object.values(profile.scripts).join(', ')} (and a dev script) and re-run, or fill "commands" in ${CONFIG_FILE}.`);
  else if (missing.length) result.next.push(`package.json has no script for: ${missing.join(', ')} — add them so the workflow can run those checks.`);
}

const fill = (text, vars) => text.replace(/\{\{(\w+)\}\}/g, (_, k) => vars[k] ?? '');
const cmdLines = Object.entries(config.commands || {}).map(([k, v]) => `- ${k}: \`${v}\``).join('\n') || '- (none yet — add package.json scripts, then fill `commands` in workflow.config.json)';
const vars = { name: config.project.name, type: config.project.type, ui_language: config.project.ui_language, base: config.branches?.base || 'main', stack: profile.claude_md.stack, commands: cmdLines };
const tpl = f => readFileSync(join(ROOT, 'templates', f), 'utf8');

create('CLAUDE.md', fill(tpl('CLAUDE.md'), vars));
create('PROGRESS.md', fill(tpl('PROGRESS.md'), vars));
for (const d of ['tz/inputs', 'specs', 'changes/archive', 'docs/adr']) {
  if (existsSync(abs(d))) result.skipped.push(d + '/'); else { mkdirSync(abs(d), { recursive: true }); writeFileSync(join(abs(d), '.gitkeep'), ''); result.created.push(d + '/'); }
}
create('docs/WORKFLOW.md', '<!-- generated by aw init-project from docs/FLOW.md — do not edit -->\n' + readFileSync(join(ROOT, 'docs', 'FLOW.md'), 'utf8'));
mergeJson('.claude/settings.json', readJson(join(ROOT, 'templates', 'settings.json')));

// .gitignore: add only the missing line
const ignoreLine = '.workflow/local/';
if (!existsSync(abs('.gitignore'))) create('.gitignore', ignoreLine + '\n');
else {
  const cur = readFileSync(abs('.gitignore'), 'utf8');
  if (cur.split(/\r?\n/).some(l => l.trim() === ignoreLine)) result.skipped.push('.gitignore');
  else { writeFileSync(abs('.gitignore'), cur + (cur === '' || cur.endsWith('\n') ? '' : '\n') + ignoreLine + '\n'); result.merged.push('.gitignore'); }
}

if (mcpNames.length) mergeJson('.mcp.json', { mcpServers: Object.fromEntries(mcpNames.map(n => [n, profile.mcp[n]])) });

if (tzMode === 'client') {
  const rel = `tz/inputs/${basename(tzPath)}`;
  if (existsSync(abs(rel))) result.skipped.push(rel);
  else { copyFileSync(tzPath, abs(rel)); result.created.push(rel); }
}

// ── next steps (printed, never executed) ─────────────────────────────────────
result.next.push(`Optional: install the TypeScript language server plugin — /plugin install ${profile.lsp_plugin}`);
if (config.verify?.screenshots === 'playwright' && !existsSync(abs('node_modules/@playwright/test'))) {
  const add = { npm: 'npm install -D', pnpm: 'pnpm add -D', yarn: 'yarn add -D', bun: 'bun add -D' }[pm];
  result.next.push(`Playwright for screenshots (download — only after the user agrees): ${add} ${profile.playwright.package} && ${exec} ${profile.playwright.browsers}`);
}
result.next.push('First commit: git add -A && git commit -m "chore: init agentic workflow"');

if (json) console.log(JSON.stringify(result));
else {
  for (const k of ['created', 'merged', 'skipped']) for (const f of result[k]) console.log(`${k.padEnd(7)} ${f}`);
  if (result.next.length) { console.log('\nNext:'); for (const n of result.next) console.log(`  - ${n}`); }
}

// Static checks of every skill and agent (002-AC12…AC15): frontmatter, model routing, read-only reviewers, command names.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseFrontmatter } from '../../scripts/lib/util.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const read = rel => readFileSync(join(ROOT, rel), 'utf8');
const SKILLS = ['spec', 'plan', 'implement', 'verify', 'archive', 'start', 'stop', 'note'];
const AGENTS = ['spec-reviewer', 'review-ac', 'review-safety', 'review-standards', 'review-tests', 'implementer'];
const REVIEWERS = AGENTS.filter(a => a !== 'implementer');
// ADR-0024 / ADR-0032 routing for skills that run in the main session.
const ROUTING = { spec: ['opus', 'high'], plan: ['opus', 'high'], implement: ['sonnet', 'medium'], verify: ['sonnet', 'medium'],
  archive: ['sonnet', 'low'], start: ['sonnet', 'low'], stop: ['sonnet', 'low'], note: ['sonnet', 'low'] };
const GATE_SKILLS = ['spec', 'plan', 'implement', 'verify', 'archive', 'stop'];
const fm = rel => parseFrontmatter(read(rel)).data;
const tools = v => (v || '').split(',').map(s => s.trim()).filter(Boolean);

test('[002-AC12] every skill and agent declares model, effort, compensates', () => {
  for (const s of SKILLS) {
    const rel = `skills/${s}/SKILL.md`;
    assert.ok(existsSync(join(ROOT, rel)), `${rel} exists`);
    const d = fm(rel);
    assert.equal(d.name, s, `${s}: name`);
    assert.ok(d.description && d.description.length > 20, `${s}: description`);
    assert.deepEqual([d.model, d.effort], ROUTING[s], `${s}: model/effort per ADR-0024`);
    assert.ok(d.compensates && d.compensates.length > 10, `${s}: compensates (ADR-0031)`);
    assert.equal(d['disable-model-invocation'] === 'true', GATE_SKILLS.includes(s), `${s}: disable-model-invocation`);
    assert.ok(read(rel).split('\n').length < 500, `${s}: under 500 lines`);
  }
  const AGENT_ROUTING = { implementer: ['sonnet', 'medium'] };
  for (const a of AGENTS) {
    const d = fm(`agents/${a}.md`);
    assert.equal(d.name, a);
    assert.deepEqual([d.model, d.effort], AGENT_ROUTING[a] || ['opus', 'high'], `${a}: model/effort per ADR-0024`);
    assert.ok(d.description && d.description.length > 20, `${a}: description`);
  }
});

test('[002-AC13] reviewers are read-only on opus', () => {
  for (const a of REVIEWERS) {
    const d = fm(`agents/${a}.md`);
    assert.deepEqual(tools(d.tools).sort(), ['Glob', 'Grep', 'Read'], `${a}: tools`);
    assert.equal(d.model, 'opus', `${a}: model`);
  }
});

test('[002-AC6] implementer is sonnet without Agent tool', () => {
  const d = fm('agents/implementer.md');
  assert.equal(d.model, 'sonnet');
  assert.ok(tools(d.tools).length > 0, 'explicit tools list');
  assert.ok(!tools(d.tools).some(t => ['Agent', 'Task'].includes(t)), 'cannot spawn agents (Agent / Task)');
  const body = read('skills/implement/SKILL.md');
  assert.doesNotMatch(body, /\/model opus/, 'a skill cannot switch the model with a slash command');
  assert.match(body, /model:\s*opus|model `opus`|`model: "?opus/i, 'escalation re-runs aw:implementer with an opus model override');
  assert.match(body, /\$\{user_config\.budget\}/, 'implement reads the budget (ADR-0032: opus on max/api)');
});

test('[002-AC14] userConfig declares budget and explain_language', () => {
  const p = JSON.parse(read('.claude-plugin/plugin.json'));
  assert.equal(p.name, 'aw');
  assert.deepEqual(p.userConfig.budget.options, ['pro', 'max', 'api']);
  assert.equal(p.userConfig.budget.default, 'pro');
  assert.equal(p.userConfig.explain_language.default, 'ru');
  for (const s of ['spec', 'plan', 'implement', 'verify', 'archive', 'start']) assert.match(read(`skills/${s}/SKILL.md`), /\$\{user_config\.explain_language\}/, `${s} reads explain_language`);
  assert.match(read('skills/verify/SKILL.md'), /\$\{user_config\.budget\}/, 'verify reads budget');
});

test('[002-AC15] every command named by hooks exists as a skill', () => {
  const lib = readdirSync(join(ROOT, 'scripts/lib')).map(f => read(`scripts/lib/${f}`)).join('\n');
  const skillsText = SKILLS.map(s => read(`skills/${s}/SKILL.md`)).join('\n') + AGENTS.map(a => read(`agents/${a}.md`)).join('\n');
  const named = [...(lib + skillsText).matchAll(/\/aw:([a-z-]+)/g)].map(m => m[1]);
  assert.ok(named.length >= 5, 'hook messages use namespaced commands');
  for (const n of new Set(named)) assert.ok(existsSync(join(ROOT, `skills/${n}/SKILL.md`)), `/aw:${n} exists`);
  assert.doesNotMatch(lib, /`\/(spec|plan|implement|verify|archive)\b/, 'no un-namespaced command names left');
});

test('[002-AC12] skills pre-approve only safe git commands', () => {
  const RISKY = /Bash\(git (branch|pull|switch|push|reset|merge|rebase) \*\)|Bash\(git push|Bash\(git reset|Bash\(git branch -[dD]|--force|-f\b|-D\b/;
  for (const s of SKILLS) assert.doesNotMatch(read(`skills/${s}/SKILL.md`).split('---')[1], RISKY, `${s}: allowed-tools too broad`);
});

test('[002-AC13] agent frontmatter is valid simple YAML (descriptions with ": " are quoted)', () => {
  for (const a of AGENTS) {
    const line = read(`agents/${a}.md`).split('\n').find(l => l.startsWith('description:'));
    const value = line.slice('description:'.length).trim();
    assert.ok(!/: /.test(value) || /^["'].*["']$/.test(value), `${a}: quote the description`);
  }
});

// ── change 003: setup and TZ skills (ADR-0024 + ADR-0042) ────────────────────
const NEW_SKILLS = ['init-project', 'discover', 'write-tz', 'review-tz', 'workflow-guide'];
const NEW_ROUTING = { discover: ['opus', 'high'], 'write-tz': ['opus', 'high'], 'review-tz': ['sonnet', 'medium'],
  'init-project': ['sonnet', 'low'], 'workflow-guide': ['sonnet', 'low'] };
const NEW_GATED = ['init-project', 'write-tz', 'review-tz'];

test('[003-AC19] new skills and tz-reviewer follow routing and read-only rules', () => {
  for (const s of NEW_SKILLS) {
    const rel = `skills/${s}/SKILL.md`;
    assert.ok(existsSync(join(ROOT, rel)), `${rel} exists`);
    const d = fm(rel);
    assert.equal(d.name, s, `${s}: name`);
    assert.ok(d.description && d.description.length > 20, `${s}: description`);
    assert.deepEqual([d.model, d.effort], NEW_ROUTING[s], `${s}: model/effort per ADR-0024 + ADR-0042`);
    assert.ok(d.compensates && d.compensates.length > 10, `${s}: compensates (ADR-0031)`);
    assert.equal(d['disable-model-invocation'] === 'true', NEW_GATED.includes(s), `${s}: disable-model-invocation`);
    assert.ok(read(rel).split('\n').length < 500, `${s}: under 500 lines`);
    const head = read(rel).split('---')[1];
    const RISKY = /Bash\(git (branch|pull|switch|push|reset|merge|rebase|tag) \*\)|Bash\(git push|Bash\(git reset|--force|-f\b|-D\b|Bash\(gh api|Bash\(npm (i|install)|Bash\(npx/;
    assert.doesNotMatch(head, RISKY, `${s}: allowed-tools too broad`);
  }
  const d = fm('agents/tz-reviewer.md');
  assert.equal(d.name, 'tz-reviewer');
  assert.deepEqual(tools(d.tools).sort(), ['Glob', 'Grep', 'Read'], 'tz-reviewer: read-only');
  assert.deepEqual([d.model, d.effort], ['opus', 'high']);
  assert.ok(d.compensates && d.compensates.length > 10, 'tz-reviewer: compensates');
  const line = read('agents/tz-reviewer.md').split('\n').find(l => l.startsWith('description:')).slice('description:'.length).trim();
  assert.ok(!/: /.test(line) || /^["'].*["']$/.test(line), 'tz-reviewer: quote the description');
  for (const s of NEW_SKILLS) assert.match(read(`skills/${s}/SKILL.md`), /\$\{user_config\.explain_language\}|ui_language/, `${s} reads a language setting`);
});

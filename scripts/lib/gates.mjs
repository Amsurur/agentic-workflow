// Gate decisions (ADR-0014). Pure logic over the project's files and git state; hook entry points only do I/O.
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { statSync } from 'node:fs';
import { branchInfo, changedFiles, toRel, matchesAny, parseFrontmatter, FROZEN } from './util.mjs';
import { findChangeDir, readIf, parseTasks } from './artifacts.mjs';
import { checkTz } from './tz.mjs';

const WRITE_TOOLS = ['Write', 'Edit', 'MultiEdit', 'NotebookEdit'];
const ALLOW = { decision: 'allow' };

// Status of changes/NNN-.../<file>.md; dir/status are null when the folder or file is missing.
export function changeStatus(projectDir, nnn, file) {
  const dir = findChangeDir(projectDir, nnn);
  if (!dir) return { dir: null, status: null };
  const text = readIf(join(dir, file));
  return { dir, status: text === null ? null : (parseFrontmatter(text).data.status || 'draft') };
}

const START_HINT = 'Start a feature with `/aw:spec NNN` (branch work/<date>-NNN-<slug>) or an S fix on a `fix/<slug>` branch.';

function sourceGate(rel, projectDir, config) {
  const b = branchInfo(projectDir, config);
  if (b.kind === 'fix') return ALLOW;
  if (b.kind === 'nogit') {
    return { decision: 'deny', rule: 'source-gate', reason: `This project is not a git repository. The workflow needs branches: run \`git init\`, then ${START_HINT}` };
  }
  if (b.kind === 'detached') {
    return { decision: 'deny', rule: 'source-gate', reason: `HEAD is detached — no branch, so no feature. ${START_HINT}` };
  }
  if (b.kind === 'protected') {
    return { decision: 'deny', rule: 'source-gate', reason: `Writing source on \`${b.name}\` is not allowed. ${START_HINT}` };
  }
  if (b.kind === 'other') {
    return { decision: 'deny', rule: 'source-gate', reason: `Branch \`${b.name}\` is not a feature or fix branch. ${START_HINT}` };
  }
  const { dir, status } = changeStatus(projectDir, b.change, 'plan.md');
  if (!dir) {
    return { decision: 'deny', rule: 'source-gate', change: b.change,
      reason: `Feature ${b.change} has no changes/${b.change}-* folder yet. Next: \`/aw:spec ${b.change}\`, then \`/aw:plan ${b.change}\`, and get both approved before writing code.` };
  }
  if (!FROZEN.includes(status)) {
    return { decision: 'deny', rule: 'source-gate', change: b.change,
      reason: `Feature ${b.change}: plan.md is "${status ?? 'missing'}" — code can be written only after the plan is approved (gate 3). Next: finish \`/aw:plan ${b.change}\` and get the user's approval.` };
  }
  return ALLOW;
}

const FROZEN_TARGET = /^(tz\/tz\.md|changes\/(archive\/)?[^/]+\/(spec|plan)\.md)$/i;
const ALWAYS_PROTECTED = ['workflow.config.json', '.workflow/'];
const LOG_HEADING = /^##\s+Log\s*$/i;
export const APPROVALS_FILE = '.workflow/local/approvals.json';

/** True when the user approved in this session after the document last changed (001-AC18). */
function userApproved(projectDir, abs, sessionId) {
  let a;
  try { a = JSON.parse(readIf(join(projectDir, APPROVALS_FILE)) || 'null'); } catch { return false; }
  if (!a || !sessionId || a.session_id !== sessionId) return false;
  let changed = 0;
  try { changed = statSync(abs).mtimeMs; } catch { /* new file */ }
  return a.ts > changed;
}

function approvalGate(rel, abs, input, projectDir, current, next) {
  const ask = `Show \`${rel}\` to the user and ask them to reply «утверждаю» / "approve" (or "go"); after that reply you may set its status.`;
  if (current === null) {
    return { decision: 'deny', rule: 'approval', reason: `A new document can't be born approved — the user hasn't seen it. Write \`${rel}\` as \`status: draft\` first. ${ask}` };
  }
  if (frozenPart(current) !== frozenPart(next) || logHeadings(current) !== logHeadings(next)) {
    return { decision: 'deny', rule: 'approval', reason: `Approving \`${rel}\` may change only the status line — this edit also changes the content. Save the content change as draft, then ask the user to approve that version.` };
  }
  if (rel.toLowerCase() === 'tz/tz.md') { // the TZ is approved only when it is clean, whatever the user said (003-AC14)
    const { problems } = checkTz(projectDir, { forApproval: true, tzText: next });
    if (problems.length) {
      return { decision: 'deny', rule: 'approval', reason: `\`${rel}\` can't be approved yet — \`node scripts/check.mjs tz --for-approval\` finds ${problems.length} problem(s): ${problems.join('; ')}. Fix them (draft first), get the TZ reviewed with \`/aw:review-tz\`, then ask the user to approve.` };
    }
  }
  if (userApproved(projectDir, abs, input.session_id)) return ALLOW;
  return { decision: 'deny', rule: 'approval', reason: `Only the user approves \`${rel}\`. ${ask} If you change the document again, it needs a fresh approval.` };
}

const TASK_TICK = /^(\s*-\s+\[)[xX ](\]\s+T\d+\s+[—–-])/;

const logHeadings = text => parseFrontmatter(text).body.split(/\r?\n/).filter(l => LOG_HEADING.test(l.trim())).length;

/** The text that must not change once approved: body without the *last* `## Log` section, task ticks ignored. */
function frozenPart(text) {
  const lines = parseFrontmatter(text).body.split(/\r?\n/);
  let start = -1;
  lines.forEach((l, i) => { if (LOG_HEADING.test(l.trim())) start = i; });
  let end = lines.length;
  if (start >= 0) { const n = lines.findIndex((l, i) => i > start && /^##\s+/.test(l)); if (n > 0) end = n; }
  return lines.filter((_, i) => start < 0 || i < start || i >= end).map(l => l.replace(TASK_TICK, '$1 $2')).join('\n').trim();
}

const lf = s => s.replace(/\r\n/g, '\n');
const plainQuotes = s => s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"'); // same length, so indexes match the original

/** One replacement the way the Edit tool does it: CRLF = LF, curly = straight quotes, empty old_string fills an empty file. */
function applyEdit(text, { old_string, new_string, replace_all }) {
  if (typeof old_string !== 'string') return null;
  const to = lf(new_string ?? '');
  if (old_string === '') return text.trim() === '' ? to : null;
  let hay = text, from = lf(old_string);
  if (!hay.includes(from)) { hay = plainQuotes(hay); from = plainQuotes(from); }
  if (!hay.includes(from)) return null;
  let out = '', pos = 0;
  for (let i = hay.indexOf(from); i >= 0; i = replace_all ? hay.indexOf(from, pos) : -1) {
    out += text.slice(pos, i) + to;
    pos = i + from.length;
  }
  return out + text.slice(pos);
}

/** Content of the file after the tool runs (LF line endings), or null when it can't be computed — callers must not read null as harmless. */
function nextContent(currentText, input) {
  const current = lf(currentText ?? '');
  const ti = input.tool_input || {};
  if (input.tool_name === 'Write') return ti.content ?? null;
  if (input.tool_name === 'Edit') return applyEdit(current, ti);
  if (input.tool_name === 'MultiEdit' && Array.isArray(ti.edits)) {
    let t = current;
    for (const e of ti.edits) { t = applyEdit(t, e); if (t === null) return null; }
    return t;
  }
  return null;
}

function frozenGate(rel, abs, input, projectDir) {
  const current = readIf(abs);
  const status = current === null ? null : parseFrontmatter(current).data.status;
  if (!FROZEN.includes(status)) {
    // Draft (or new file) → approved is the human gate: allowed only after the user's explicit approval.
    const next = nextContent(current, input);
    if (next === null && current !== null) {
      return { decision: 'deny', rule: 'approval', reason: `This edit of \`${rel}\` can't be checked (the text to replace isn't in the file), so it could approve the document unseen. Re-read the file and edit with its exact text.` };
    }
    if (next !== null && FROZEN.includes(parseFrontmatter(next).data.status)) return approvalGate(rel, abs, input, projectDir, current, next);
    return ALLOW;
  }
  const next = nextContent(current, input);
  if (next === null) {
    return { decision: 'deny', rule: 'frozen-artifact', reason: `\`${rel}\` is "${status}" and this edit can't be checked (the text to replace isn't in the file verbatim). Re-read the file and edit with its exact text — only task ticks and the \`## Log\` section may change.` };
  }
  const isTz = rel.toLowerCase() === 'tz/tz.md';
  const how = isTz
    ? 'An approved TZ changes only through a change request: write `tz/changes/CR-NNN.md` and bump the TZ version.'
    : 'Once approved, only task ticks (`- [ ]` → `- [x]`), the existing `## Log` section and a change between approved / in-progress / review / done are editable. To change scope, stop and ask the user — a changed spec or plan needs a new approval.';
  const nextStatus = parseFrontmatter(next).data.status;
  if (!FROZEN.includes(nextStatus)) {
    return { decision: 'deny', rule: 'frozen-artifact', reason: `\`${rel}\` is "${status}"; setting it back to "${nextStatus ?? 'no status'}" would unfreeze it. ${how}` };
  }
  if (frozenPart(current) !== frozenPart(next) || logHeadings(current) !== logHeadings(next)) {
    return { decision: 'deny', rule: 'frozen-artifact', reason: `\`${rel}\` is "${status}" and its body is frozen. ${how}` };
  }
  return ALLOW;
}

/** @returns {{decision:'allow'|'deny', rule?:string, reason?:string, change?:string}} */
export function decidePreToolUse(input, { projectDir, config }) {
  if (!config || !WRITE_TOOLS.includes(input?.tool_name)) return ALLOW;
  const ti = input.tool_input || {};
  const abs = ti.file_path || ti.notebook_path;
  const rel = toRel(projectDir, abs);
  if (!rel) return ALLOW;
  const change = branchInfo(projectDir, config).change;
  if (matchesAny(rel, ALWAYS_PROTECTED)) {
    return { decision: 'deny', rule: 'protected-path', change, reason: `\`${rel}\` belongs to the workflow itself (its config or its state) and only the user changes it. Ask the user if it needs to change.` };
  }
  if (matchesAny(rel, config.paths.protected) || matchesAny(rel, config.paths.generated)) {
    return { decision: 'deny', rule: 'protected-path', change, reason: `\`${rel}\` is a protected path in workflow.config.json (paths.protected / paths.generated) and must not be written by the agent.` };
  }
  if (FROZEN_TARGET.test(rel)) {
    const d = frozenGate(rel, join(projectDir, rel), input, projectDir);
    return d.decision === 'deny' ? { ...d, change } : d;
  }
  if (matchesAny(rel, config.paths.source)) return sourceGate(rel, projectDir, config);
  return ALLOW;
}

const NOT_DONE = /(not done|не сделано)/i;

/** True when every id appears after a "Not done" / "Не сделано" marker in the message. */
export function listedAsNotDone(message, ids) {
  const m = NOT_DONE.exec(message || '');
  if (!m) return false;
  const tail = message.slice(m.index);
  return ids.every(id => new RegExp(`(^|[^\\w])${id}(?!\\d)`).test(tail));
}

const sourceChanges = (projectDir, config) =>
  changedFiles(projectDir, config.branches.base).filter(f => matchesAny(f, config.paths.source));
// Work outside the planning folders (code, tests in e2e/, docs …) means implementation has started.
const workChanges = (projectDir, config) =>
  changedFiles(projectDir, config.branches.base).filter(f => !matchesAny(f, ['changes/', '.workflow/']));

/** Stop and SubagentStop (ADR-0009, ADR-0014, ADR-0026). @returns {{decision:'allow'|'block', rule?, reason?, change?}} */
export function decideStop(input, { projectDir, config }) {
  if (!config || input?.stop_hook_active) return ALLOW;
  const who = input.hook_event_name === 'SubagentStop' ? 'This subagent' : 'You';
  const b = branchInfo(projectDir, config);

  if (b.kind === 'fix') {
    const files = sourceChanges(projectDir, config);
    if (files.length > 2) {
      return { decision: 'block', rule: 'fix-too-big', detail: `${files.length} source files`,
        reason: `This fix touches ${files.length} source files (${files.slice(0, 5).join(', ')}${files.length > 5 ? ', …' : ''}) — that is M-size work, not an S fix. Tell the user, then either reduce the fix to ≤2 files or move it to a feature with \`/aw:spec NNN\`.` };
    }
    return ALLOW;
  }
  if (b.kind !== 'work') return ALLOW;

  const { dir, status } = changeStatus(projectDir, b.change, 'plan.md');
  if (!dir || !FROZEN.includes(status)) return ALLOW;
  const tasks = parseTasks(readIf(join(dir, 'plan.md')));
  const open = tasks.filter(t => !t.done);
  if (!open.length) return ALLOW;
  const started = tasks.some(t => t.done) || workChanges(projectDir, config).length > 0;
  if (!started) return ALLOW;
  if (listedAsNotDone(input.last_assistant_message, open.map(t => t.id))) return ALLOW;
  const list = open.map(t => `${t.id} — ${t.text}`).join('; ');
  return { decision: 'block', rule: 'open-tasks', change: b.change, detail: `open: ${open.map(t => t.id).join(', ')}`,
    reason: `${who} cannot stop silently: feature ${b.change} has open tasks: ${list}. Either finish them (tick each in plan.md after its commit), or end with the per-AC report and list every open task under a "Not done" heading with the reason (ADR-0009).` };
}

// ── Bash: test output filter (ADR-0041) ─────────────────────────────────────
const SAFE_ARG = /^[\w./@+-]+$/;
const SHELL_OPS = /[;&|<>`$()\\\n"'*?{}~!#]/;
const PLUGIN_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

function isTestCommand(cmd, commands = {}) {
  if (typeof commands.test === 'string' && cmd === commands.test.trim()) return true;
  const t = commands.test_one;
  if (typeof t !== 'string' || t.split('{file}').length !== 2) return false;
  const [pre, post] = t.trim().split('{file}');
  if (!cmd.startsWith(pre) || !cmd.endsWith(post) || cmd.length < pre.length + post.length) return false;
  return SAFE_ARG.test(cmd.slice(pre.length, cmd.length - post.length));
}

/** The Bash tool_input with the test command wrapped by the filter, or null when the command isn't the project's test command. */
export function wrapTestCommand(input, { config }) {
  if (!config || input?.tool_name !== 'Bash') return null;
  const ti = input.tool_input || {};
  const cmd = typeof ti.command === 'string' ? ti.command.trim() : '';
  if (!cmd || cmd.includes('test-filter.mjs') || SHELL_OPS.test(cmd) || !isTestCommand(cmd, config.commands)) return null;
  const root = process.env.CLAUDE_PLUGIN_ROOT || PLUGIN_ROOT;
  const script = `${root}/scripts/test-filter.mjs`;
  return { ...ti, command: `node ${/^[\w./@+-]+$/.test(script) ? script : `'${script.replace(/'/g, `'\\''`)}'`} -- ${cmd}` };
}

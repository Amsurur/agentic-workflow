// Gate decisions (ADR-0014). Pure logic over the project's files and git state; hook entry points only do I/O.
import { join } from 'node:path';
import { parseBranch } from './branch.mjs';
import { currentBranch, changedFiles } from './git.mjs';
import { toRel, matchesAny } from './paths.mjs';
import { parseFrontmatter, FROZEN } from './frontmatter.mjs';
import { findChangeDir, readIf, parseTasks } from './artifacts.mjs';

const WRITE_TOOLS = ['Write', 'Edit', 'MultiEdit', 'NotebookEdit'];
const ALLOW = { decision: 'allow' };

export function branchInfo(projectDir, config) {
  return parseBranch(currentBranch(projectDir), config);
}

// Status of changes/NNN-.../<file>.md; dir/status are null when the folder or file is missing.
export function changeStatus(projectDir, nnn, file) {
  const dir = findChangeDir(projectDir, nnn);
  if (!dir) return { dir: null, status: null };
  const text = readIf(join(dir, file));
  return { dir, status: text === null ? null : (parseFrontmatter(text).data.status || 'draft') };
}

const START_HINT = 'Start a feature with `/spec NNN` (branch work/<date>-NNN-<slug>) or an S fix on a `fix/<slug>` branch.';

function sourceGate(rel, projectDir, config) {
  const b = branchInfo(projectDir, config);
  if (b.kind === 'fix' || b.kind === 'detached') return ALLOW;
  if (b.kind === 'protected') {
    return { decision: 'deny', rule: 'source-gate', reason: `Writing source on \`${b.name}\` is not allowed. ${START_HINT}` };
  }
  if (b.kind === 'other') {
    return { decision: 'deny', rule: 'source-gate', reason: `Branch \`${b.name}\` is not a feature or fix branch. ${START_HINT}` };
  }
  const { dir, status } = changeStatus(projectDir, b.change, 'plan.md');
  if (!dir) {
    return { decision: 'deny', rule: 'source-gate', change: b.change,
      reason: `Feature ${b.change} has no changes/${b.change}-* folder yet. Next: \`/spec ${b.change}\`, then \`/plan ${b.change}\`, and get both approved before writing code.` };
  }
  if (!FROZEN.includes(status)) {
    return { decision: 'deny', rule: 'source-gate', change: b.change,
      reason: `Feature ${b.change}: plan.md is "${status ?? 'missing'}" — code can be written only after the plan is approved (gate 3). Next: finish \`/plan ${b.change}\` and get the user's approval.` };
  }
  return ALLOW;
}

const FROZEN_TARGET = /^(tz\/TZ\.md|changes\/(archive\/)?[^/]+\/(spec|plan)\.md)$/;
const TASK_TICK = /^(\s*-\s+\[)[xX ](\]\s+T\d+\s+[—–-])/;

/** The text that must not change once approved: body without the Log section, task ticks ignored. */
function frozenPart(text) {
  const { body } = parseFrontmatter(text);
  const out = [];
  let inLog = false;
  for (const line of body.split(/\r?\n/)) {
    if (/^##\s+/.test(line)) inLog = /^##\s+Log\s*$/i.test(line.trim());
    if (inLog) continue;
    out.push(line.replace(TASK_TICK, '$1 $2'));
  }
  return out.join('\n').trim();
}

/** Content of the file after the tool runs, or null when it can't be computed (the tool will fail on its own). */
function nextContent(current, input) {
  const ti = input.tool_input || {};
  if (input.tool_name === 'Write') return ti.content ?? null;
  const apply = (text, { old_string, new_string, replace_all }) => {
    if (typeof old_string !== 'string' || !text.includes(old_string)) return null;
    return replace_all ? text.split(old_string).join(new_string ?? '') : text.replace(old_string, () => new_string ?? '');
  };
  if (input.tool_name === 'Edit') return apply(current, ti);
  if (input.tool_name === 'MultiEdit' && Array.isArray(ti.edits)) {
    let t = current;
    for (const e of ti.edits) { t = apply(t, e); if (t === null) return null; }
    return t;
  }
  return null;
}

function frozenGate(rel, abs, input) {
  const current = readIf(abs);
  if (current === null) return ALLOW;
  const status = parseFrontmatter(current).data.status;
  if (!FROZEN.includes(status)) return ALLOW;
  const next = nextContent(current, input);
  if (next === null) return ALLOW;
  const isTz = rel === 'tz/TZ.md';
  const how = isTz
    ? 'An approved TZ changes only through a change request: write `tz/changes/CR-NNN.md` and bump the TZ version.'
    : 'Once approved, only task ticks (`- [ ]` → `- [x]`), the `## Log` section and a forward status change are editable. To change scope, stop and ask the user — a changed spec or plan needs a new approval.';
  const nextStatus = parseFrontmatter(next).data.status;
  if (!FROZEN.includes(nextStatus)) {
    return { decision: 'deny', rule: 'frozen-artifact', reason: `\`${rel}\` is "${status}"; setting it back to "${nextStatus ?? 'no status'}" would unfreeze it. ${how}` };
  }
  if (frozenPart(current) !== frozenPart(next)) {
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
  if (matchesAny(rel, config.paths.protected) || matchesAny(rel, config.paths.generated)) {
    return { decision: 'deny', rule: 'protected-path', reason: `\`${rel}\` is a protected path in workflow.config.json (paths.protected / paths.generated) and must not be written by the agent.` };
  }
  if (FROZEN_TARGET.test(rel)) return frozenGate(rel, join(projectDir, rel), input);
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

/** Stop and SubagentStop (ADR-0009, ADR-0014, ADR-0026). @returns {{decision:'allow'|'block', rule?, reason?, change?}} */
export function decideStop(input, { projectDir, config }) {
  if (!config || input?.stop_hook_active) return ALLOW;
  const who = input.hook_event_name === 'SubagentStop' ? 'This subagent' : 'You';
  const b = branchInfo(projectDir, config);

  if (b.kind === 'fix') {
    const files = sourceChanges(projectDir, config);
    if (files.length > 2) {
      return { decision: 'block', rule: 'fix-too-big',
        reason: `This fix touches ${files.length} source files (${files.slice(0, 5).join(', ')}${files.length > 5 ? ', …' : ''}) — that is M-size work, not an S fix. Tell the user, then either reduce the fix to ≤2 files or move it to a feature with \`/spec NNN\`.` };
    }
    return ALLOW;
  }
  if (b.kind !== 'work') return ALLOW;

  const { dir, status } = changeStatus(projectDir, b.change, 'plan.md');
  if (!dir || !FROZEN.includes(status)) return ALLOW;
  const tasks = parseTasks(readIf(join(dir, 'plan.md')));
  const open = tasks.filter(t => !t.done);
  if (!open.length) return ALLOW;
  const started = tasks.some(t => t.done) || sourceChanges(projectDir, config).length > 0;
  if (!started) return ALLOW;
  if (listedAsNotDone(input.last_assistant_message, open.map(t => t.id))) return ALLOW;
  const list = open.map(t => `${t.id} — ${t.text}`).join('; ');
  return { decision: 'block', rule: 'open-tasks', change: b.change,
    reason: `${who} cannot stop silently: feature ${b.change} has open tasks: ${list}. Either finish them (tick each in plan.md after its commit), or end with the per-AC report and list every open task under a "Not done" heading with the reason (ADR-0009).` };
}

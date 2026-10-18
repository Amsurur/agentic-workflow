// Gate decisions (ADR-0014). Pure logic over the project's files and git state; hook entry points only do I/O.
import { join } from 'node:path';
import { parseBranch } from './branch.mjs';
import { currentBranch } from './git.mjs';
import { toRel, matchesAny } from './paths.mjs';
import { parseFrontmatter, FROZEN } from './frontmatter.mjs';
import { findChangeDir, readIf } from './artifacts.mjs';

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

/** @returns {{decision:'allow'|'deny', rule?:string, reason?:string, change?:string}} */
export function decidePreToolUse(input, { projectDir, config }) {
  if (!config || !WRITE_TOOLS.includes(input?.tool_name)) return ALLOW;
  const ti = input.tool_input || {};
  const rel = toRel(projectDir, ti.file_path || ti.notebook_path);
  if (!rel) return ALLOW;
  if (matchesAny(rel, config.paths.source)) return sourceGate(rel, projectDir, config);
  return ALLOW;
}

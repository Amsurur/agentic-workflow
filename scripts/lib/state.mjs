// SessionStart state block (ADR-0008): where we are and what comes next, ≤ 30 lines.
import { join } from 'node:path';
import { branchInfo } from './gates.mjs';
import { findChangeDir, readIf, parseTasks, parseEvidence, parseAcLines } from './artifacts.mjs';
import { parseFrontmatter } from './frontmatter.mjs';

const MAX_LINES = 30;
const MAX_LEN = 200;
const clip = s => (s.length > MAX_LEN ? s.slice(0, MAX_LEN - 1) + '…' : s);
const statusOf = text => (text === null ? null : parseFrontmatter(text).data.status || 'draft');

function nextStep(nnn, specS, planS, tasks, acs, ev) {
  if (!specS) return `\`/spec ${nnn}\` — write the feature spec`;
  if (specS === 'draft') return `finish spec.md and get it approved (gate 2)`;
  if (!planS) return `\`/plan ${nnn}\` — write the plan`;
  if (planS === 'draft') return `finish plan.md and get it approved (gate 3)`;
  const open = tasks.filter(t => !t.done);
  if (open.length) return `\`/implement ${nnn}\` — continue with ${open[0].id}`;
  if (!ev) return `\`/verify ${nnn}\` — prove every AC and fill evidence.md`;
  const unproven = acs.map(a => a.id).filter(id => ev.find(r => r.ac === id)?.status !== 'ok');
  if (unproven.length) return `\`/verify ${nnn}\` — unproven: ${unproven.join(', ')}`;
  return `open the PR, then \`/archive ${nnn}\` after merge`;
}

export function sessionState(input, { projectDir, config, errors = [] }) {
  const out = [`[agentic-workflow] session ${input?.source || 'start'}`];
  if (errors.length) out.push(`⚠ workflow.config.json: ${errors.join('; ')}`);
  if (!config) return out.join('\n');
  const b = branchInfo(projectDir, config);
  out.push(`Branch: ${b.name || '(none)'}`);

  if (b.kind === 'fix') {
    out.push('Mode: S fix — at most 2 source files, no spec/plan; run the checks before you stop.');
  } else if (b.kind !== 'work') {
    out.push('No active feature. Start one with `/spec NNN` (branch work/<date>-NNN-<slug>) or an S fix on `fix/<slug>`.');
  } else {
    const nnn = b.change;
    const dir = findChangeDir(projectDir, nnn);
    const specT = dir && readIf(join(dir, 'spec.md'));
    const planT = dir && readIf(join(dir, 'plan.md'));
    const evT = dir && readIf(join(dir, 'evidence.md'));
    const specS = statusOf(specT ?? null), planS = statusOf(planT ?? null);
    const tasks = parseTasks(planT || '');
    const acs = parseAcLines(specT || '');
    const ev = evT ? parseEvidence(evT) : null;
    out.push(`Feature: ${nnn}${dir ? ` (${dir.slice(projectDir.length + 1)})` : ' — no changes/ folder yet'}`);
    out.push(`Spec: ${specS ?? 'missing'} · Plan: ${planS ?? 'missing'}${ev ? ' · Evidence: present' : ''}`);
    if (tasks.length) {
      const done = tasks.filter(t => t.done).length;
      const cur = tasks.find(t => !t.done);
      out.push(`Tasks: ${done}/${tasks.length} done${cur ? ` · current: ${cur.id} — ${cur.text}` : ''}`);
    }
    out.push(`Next: ${nextStep(nnn, specS, planS, tasks, acs, ev)}`);
    out.push('State lives in the files above — re-read plan.md before continuing.');
  }
  return out.slice(0, MAX_LINES).map(clip).join('\n');
}

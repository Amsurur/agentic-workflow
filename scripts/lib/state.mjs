// SessionStart state block (ADR-0008): where we are and what comes next, ≤ 30 lines.
import { join } from 'node:path';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { branchInfo, parseFrontmatter } from './util.mjs';
import { findChangeDir, readIf, parseTasks, parseEvidence, parseAcLines } from './artifacts.mjs';

const MAX_LINES = 30;
const MAX_LEN = 200;
const GUIDE_MARKER = '.workflow/local/guide-shown';
const GUIDE_HINT = 'New here? `/aw:workflow-guide` — an interactive guide: what is in progress and what to run next.';
const clip = s => (s.length > MAX_LEN ? s.slice(0, MAX_LEN - 1) + '…' : s);
const statusOf = text => (text === null ? null : parseFrontmatter(text).data.status || 'draft');

function nextStep(nnn, specS, planS, tasks, acs, ev) {
  if (!specS) return `\`/aw:spec ${nnn}\` — write the feature spec`;
  if (specS === 'draft') return `finish spec.md and get it approved (gate 2)`;
  if (!planS) return `\`/aw:plan ${nnn}\` — write the plan`;
  if (planS === 'draft') return `finish plan.md and get it approved (gate 3)`;
  const open = tasks.filter(t => !t.done);
  if (open.length) return `\`/aw:implement ${nnn}\` — continue with ${open[0].id}`;
  if (!ev) return `\`/aw:verify ${nnn}\` — prove every AC and fill evidence.md`;
  const unproven = acs.map(a => a.id).filter(id => ev.find(r => r.ac === id)?.status !== 'ok');
  if (unproven.length) return `\`/aw:verify ${nnn}\` — unproven: ${unproven.join(', ')}`;
  return `open the PR, then \`/aw:archive ${nnn}\` after merge`;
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
    out.push('No active feature. Start one with `/aw:spec NNN` (branch work/<date>-NNN-<slug>) or an S fix on `fix/<slug>`.');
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
  // One-time hint (003-AC17, D5): shown when the marker is absent, the marker is written right away.
  const marker = join(projectDir, GUIDE_MARKER);
  let lines = out.slice(0, MAX_LINES);
  if (!existsSync(marker)) {
    lines = [...out.slice(0, MAX_LINES - 1), GUIDE_HINT];
    try { mkdirSync(join(marker, '..'), { recursive: true }); writeFileSync(marker, new Date().toISOString() + '\n'); } catch { /* read-only: the hint may repeat */ }
  }
  return lines.map(clip).join('\n');
}

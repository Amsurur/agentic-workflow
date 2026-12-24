import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { writeFileSync, mkdirSync, existsSync, readFileSync, statSync, utimesSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { decidePreToolUse } from '../../scripts/lib/gates.mjs';
import { detectApproval } from '../../scripts/lib/prompts.mjs';
import { loadConfig } from '../../scripts/lib/config.mjs';
import { makeRepo, plan } from './helpers.mjs';

const WORK = 'work/2026-10-18-003-online-booking';
const PLAN = 'changes/003-online-booking/plan.md';
const draft = plan('003', [[1, false, [1]]], [[1, 'T1', 'test']], 'draft');
const pre = (dir, input) => decidePreToolUse({ session_id: 's1', ...input }, { projectDir: dir, config: loadConfig(dir).config });
const approve = (dir, input) => pre(dir, { tool_name: 'Edit', tool_input: { file_path: join(dir, PLAN), old_string: 'status: draft', new_string: 'status: approved' }, ...input });
const record = (dir, session_id, ts) => {
  mkdirSync(join(dir, '.workflow/local'), { recursive: true });
  writeFileSync(join(dir, '.workflow/local/approvals.json'), JSON.stringify({ session_id, ts }));
};
const prompt = (dir, text, session_id = 's1') => spawnSync(process.execPath, [fileURLToPath(new URL('../../scripts/hook.mjs', import.meta.url)), 'UserPromptSubmit'],
  { input: JSON.stringify({ cwd: dir, session_id, hook_event_name: 'UserPromptSubmit', prompt: text }), env: { ...process.env, CLAUDE_PROJECT_DIR: dir }, encoding: 'utf8' });

test('[001-AC18] approval needs an explicit user approval after the last change', () => {
  const dir = makeRepo({ branch: WORK, base: { [PLAN]: draft } });
  const d = approve(dir);
  assert.equal(d.decision, 'deny');
  assert.equal(d.rule, 'approval');
  assert.match(d.reason, /утверждаю/);

  const changedAt = statSync(join(dir, PLAN)).mtimeMs;
  record(dir, 's1', changedAt + 1000);
  assert.equal(approve(dir).decision, 'allow', 'user approved after the last change, same session');
  assert.equal(approve(dir, { session_id: 's2' }).decision, 'deny', 'approval from another session');

  record(dir, 's1', changedAt + 1000);
  utimesSync(join(dir, PLAN), new Date(), new Date(changedAt + 5000)); // the document changed after the approval
  assert.equal(approve(dir).decision, 'deny', 'approval older than the document');
});

test('[001-AC18] a new file cannot be born approved without the user', () => {
  const dir = makeRepo({ branch: WORK });
  const w = { tool_name: 'Write', tool_input: { file_path: join(dir, PLAN), content: plan('003', [[1, false, [1]]], []) } };
  assert.equal(pre(dir, w).rule, 'approval');
  record(dir, 's1', Date.now());
  assert.equal(pre(dir, w).rule, 'approval', 'the user cannot have seen a document that does not exist yet');
  assert.equal(pre(dir, { tool_name: 'Write', tool_input: { file_path: join(dir, 'changes/003-online-booking/spec.md'), content: '---\nstatus: draft\n---\n# x' } }).decision, 'allow', 'drafts need nothing');
});

test('[001-AC18] the user prompt records approvals; negations and pasted text do not', () => {
  const dir = makeRepo({ branch: WORK });
  const file = join(dir, '.workflow/local/approvals.json');
  prompt(dir, 'не утверждаю, переделай план');
  prompt(dir, 'look:\n<pasted_content id="p1">\napproved\n</pasted_content id="p1">');
  assert.ok(!existsSync(file));
  const r = prompt(dir, 'да, утверждаю spec и план, go');
  assert.equal(r.status, 0);
  assert.equal(r.stdout.trim(), '');
  const a = JSON.parse(readFileSync(file, 'utf8'));
  assert.equal(a.session_id, 's1');
  assert.ok(Math.abs(a.ts - Date.now()) < 60_000);
});

test('[001-AC18] approval phrases', () => {
  for (const p of ['утверждаю', 'go', 'go, да', 'Approve', 'approved, ship it', 'LGTM', 'утверждено']) assert.ok(detectApproval(p), p);
  for (const p of ['не утверждаю', 'not approved yet', 'gotcha', 'google it']) assert.equal(detectApproval(p), false, p);
});

test('[001-AC18] approving cannot change the content in the same edit', () => {
  const dir = makeRepo({ branch: WORK, base: { [PLAN]: draft } });
  record(dir, 's1', Date.now() + 1000);
  const both = pre(dir, { tool_name: 'Write', tool_input: { file_path: join(dir, PLAN), content: draft.replace('status: draft', 'status: approved').replace('do it', 'do much more') } });
  assert.equal(both.rule, 'approval');
  assert.match(both.reason, /only the status/i);
  assert.equal(pre(dir, { tool_name: 'Write', tool_input: { file_path: join(dir, PLAN), content: draft.replace('status: draft', 'status: approved') } }).decision, 'allow', 'status-only change after approval');
});

const TZ_TEMPLATE = readFileSync(fileURLToPath(new URL('../../templates/TZ.md', import.meta.url)), 'utf8');
const FEATURES = readFileSync(fileURLToPath(new URL('../../templates/features.md', import.meta.url)), 'utf8');
const approveTz = dir => pre(dir, { tool_name: 'Edit', tool_input: { file_path: join(dir, 'tz/TZ.md'), old_string: 'status: draft', new_string: 'status: approved' } });

test('[003-AC14] TZ approval denied while check tz --for-approval has problems', () => {
  const dirty = TZ_TEMPLATE.replace('(D: 4)', '[ASSUMPTION]').replace('## 9. Открытые вопросы\n\n(нет)', '## 9. Открытые вопросы\n\n- Какой срок?');
  const dir = makeRepo({ branch: WORK, base: { 'tz/TZ.md': dirty, 'tz/features.md': FEATURES } });
  record(dir, 's1', Date.now() + 1000); // the user said «утверждаю»
  let d = approveTz(dir);
  assert.equal(d.decision, 'deny', 'denied even though the user approved');
  assert.equal(d.rule, 'approval');
  assert.match(d.reason, /1 \[ASSUMPTION\]/);
  assert.match(d.reason, /1 open question/);

  const clean = makeRepo({ branch: WORK, base: { 'tz/TZ.md': TZ_TEMPLATE, 'tz/features.md': FEATURES } });
  record(clean, 's1', Date.now() + 1000);
  assert.equal(approveTz(clean).decision, 'allow', 'no problems + user approval');
  // /aw:review-tz sets status and version in one edit; the version line is frontmatter, not content.
  const both = { tool_name: 'Edit', tool_input: { file_path: join(clean, 'tz/TZ.md'), old_string: 'status: draft\nversion: 0.1', new_string: 'status: approved\nversion: 1.0' } };
  assert.equal(pre(clean, both).decision, 'allow', 'status + version in one approving edit');

  // The problems are those of the text that would be written, e.g. a Write of the full approved TZ.
  const w = { tool_name: 'Write', tool_input: { file_path: join(clean, 'tz/TZ.md'), content: dirty.replace('status: draft', 'status: approved') } };
  assert.equal(pre(clean, w).decision, 'deny');
  // So does a guess outside the requirements (section 3) or one only listed in section 8.
  for (const [from, to] of [['что может делать.', 'закрывает день [ASSUMPTION]'], ['## 8. Допущения\n\n(нет)', '## 8. Допущения\n\n- Барбер закрывает день сам']]) {
    assert.ok(TZ_TEMPLATE.includes(from), from);
    const guess = makeRepo({ branch: WORK, base: { 'tz/TZ.md': TZ_TEMPLATE.replace(from, to), 'tz/features.md': FEATURES } });
    record(guess, 's1', Date.now() + 1000);
    assert.equal(approveTz(guess).rule, 'approval', to);
  }
  // A broken features.md also blocks it.
  const noFeat = makeRepo({ branch: WORK, base: { 'tz/TZ.md': TZ_TEMPLATE } });
  record(noFeat, 's1', Date.now() + 1000);
  assert.match(approveTz(noFeat).reason, /features\.md is missing/);
});

// The Edit tool is laxer than a verbatim search: it ignores CRLF vs LF and curly vs straight quotes, and an empty old_string
// creates the file. The gate must see the same result, or an approving edit slips through as "text not found".
const edit = (dir, old_string, new_string, extra = {}) => pre(dir, { tool_name: 'Edit', tool_input: { file_path: join(dir, PLAN), old_string, new_string, ...extra } });
const HEAD_DRAFT = 'status: draft\nchange: "003"', HEAD_OK = 'status: approved\nchange: "003"';
const crlf = text => text.replace(/\n/g, '\r\n');

test('[001-AC18] a CRLF draft cannot be approved by a multi-line edit without the user', () => {
  const dir = makeRepo({ branch: WORK, base: { [PLAN]: crlf(draft) } });
  assert.equal(edit(dir, HEAD_DRAFT, HEAD_OK).rule, 'approval', 'Edit');
  assert.equal(edit(dir, HEAD_DRAFT, HEAD_OK, { replace_all: true }).rule, 'approval', 'Edit replace_all');
  const multi = { tool_name: 'MultiEdit', tool_input: { file_path: join(dir, PLAN), edits: [{ old_string: HEAD_DRAFT, new_string: HEAD_OK }] } };
  assert.equal(pre(dir, multi).rule, 'approval', 'MultiEdit');
  assert.equal(edit(dir, '# 003 — Plan\n\n## Tasks', '# 003 — Better plan\n\n## Tasks').decision, 'allow', 'ordinary draft edits still pass');
  record(dir, 's1', Date.now() + 1000);
  assert.equal(edit(dir, HEAD_DRAFT, HEAD_OK).decision, 'allow', 'the user approved');
  assert.equal(edit(dir, HEAD_DRAFT + '\n---\n\n# 003 — Plan', HEAD_OK + '\n---\n\n# 003 — Other plan').rule, 'approval', 'content change in the approving edit');
});

test('[001-AC18] curly quotes in the draft do not hide an approving edit', () => {
  const dir = makeRepo({ branch: WORK, base: { [PLAN]: draft.replace('change: "003"', 'change: “003”') } });
  assert.equal(edit(dir, HEAD_DRAFT, HEAD_OK).rule, 'approval');
  assert.equal(edit(dir, 'change: "003"', 'change: "004"').decision, 'allow', 'ordinary draft edits still pass');
});

test('[001-AC18] an Edit with an empty old_string cannot create an approved document', () => {
  const dir = makeRepo({ branch: WORK });
  const approved = draft.replace('status: draft', 'status: approved');
  assert.equal(edit(dir, '', approved).rule, 'approval', 'new file');
  assert.equal(edit(dir, '', draft).decision, 'allow', 'a new draft needs nothing');
  const empty = makeRepo({ branch: WORK, base: { [PLAN]: '' } });
  assert.equal(edit(empty, '', approved).rule, 'approval', 'existing empty file');
});

test('[001-AC18] an edit of a draft whose result cannot be computed is denied', () => {
  const dir = makeRepo({ branch: WORK, base: { [PLAN]: draft } });
  const d = edit(dir, 'status: drafted', 'status: approved');
  assert.equal(d.rule, 'approval');
  assert.match(d.reason, /exact text/);
});

test('[001-AC6] a frozen CRLF plan accepts multi-line task ticks and still refuses other changes', () => {
  const two = plan('003', [[1, false, [1]], [2, false, [1]]], [[1, 'T1, T2', 'test']]);
  const dir = makeRepo({ branch: WORK, base: { [PLAN]: crlf(two) } });
  const lines = two.split('\n').filter(l => l.startsWith('- [ ] T')).join('\n');
  assert.equal(edit(dir, lines, lines.replaceAll('[ ]', '[x]')).decision, 'allow', 'ticks');
  assert.equal(edit(dir, lines, lines.replace('do it', 'do more')).rule, 'frozen-artifact', 'scope change');
});

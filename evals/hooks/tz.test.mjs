import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkTz } from '../../scripts/lib/tz.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const CHECK = join(ROOT, 'scripts/check.mjs');
const TITLES = ['Цель и метрика успеха', 'Глоссарий', 'Роли и права', 'Сущности и статусы', 'Функциональные требования', 'Нефункциональные требования', 'Вне рамок', 'Допущения', 'Открытые вопросы'];

function project(files) {
  const dir = mkdtempSync(join(tmpdir(), 'aw-tz-'));
  for (const [rel, text] of Object.entries(files)) { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), text); }
  return dir;
}
const tz = ({ reqs = ['- R-001 [MVP] — Клиент записывается на услугу (D: 4)', '- R-002 [later] — Напоминания (D: 7)'], open = '(нет)', roles = 'текст', assumed = '(нет)', skip = [], status = 'draft' } = {}) =>
  `---\nstatus: ${status}\nversion: 0.1\n---\n\n# ТЗ\n\n` +
  TITLES.map((t, i) => skip.includes(i + 1) ? '' : `## ${i + 1}. ${t}\n\n${({ 2: roles, 4: reqs.join('\n'), 7: assumed, 8: open })[i] ?? 'текст'}\n`).join('\n');
const features = rows => `# Фичи\n\n| Фича | R-ID | Порядок |\n|---|---|---|\n${rows.join('\n')}\n`;
const GOOD_F = features(['| Запись | R-001 | 1 |', '| Напоминания | R-002 | MVP+1 |']);
const run = (dir, ...a) => { const r = spawnSync(process.execPath, [CHECK, 'tz', '--dir', dir, ...a], { encoding: 'utf8' }); return { code: r.status, out: r.stdout + r.stderr }; };

test('[003-AC11] check tz reports structure, R-ID, source and features problems; --for-approval counts assumptions', () => {
  let dir = project({ 'tz/TZ.md': tz(), 'tz/features.md': GOOD_F });
  assert.deepEqual(checkTz(dir).problems, []);
  assert.equal(run(dir).code, 0);

  // Structure and requirement problems, one run, exit 1.
  dir = project({
    'tz/TZ.md': tz({ skip: [3, 7], reqs: [
      '- R-001 [MVP] — ok (D: 4)', '- R-001 [later] — дубль (D: 4)', '- R-1 [MVP] — короткий id (D: 4)',
      '- R-003 — без приоритета (D: 4)', '- R-004 [MVP] — без источника', '- R-005 [MVP] — ASSUMPTION [ASSUMPTION]'] }),
    'tz/features.md': features(['| Запись | R-001, R-005, R-009 | 1 |']),
  });
  const r = run(dir);
  assert.equal(r.code, 1);
  assert.match(r.out, /section 3\b/i);
  assert.match(r.out, /section 7\b/i);
  assert.match(r.out, /R-001.*duplicate/i);
  assert.match(r.out, /R-1\b.*format/i);
  assert.match(r.out, /R-003.*priority/i);
  assert.match(r.out, /R-004.*source/i);
  assert.match(r.out, /R-009.*not in/i, 'features.md refers to an unknown R-ID');
  assert.match(r.out, /R-004.*no feature/i, 'MVP requirement without a feature');
  assert.doesNotMatch(r.out, /R-003.*no feature/i, 'later/unprioritised is not an MVP gap');
  assert.match(r.out, /assumptions: 1/);

  // Assumptions and open questions: info normally, problems with --for-approval.
  dir = project({
    'tz/TZ.md': tz({ reqs: ['- R-001 [MVP] — a [ASSUMPTION]', '- R-002 [later] — b (D: 1)'], open: '- Какой срок?\n- Кто платит?' }),
    'tz/features.md': GOOD_F,
  });
  const c = checkTz(dir);
  assert.deepEqual(c.problems, []);
  assert.equal(c.assumptions, 1);
  assert.equal(c.openQuestions, 2);
  assert.match(run(dir).out, /assumptions: 1 · open questions: 2/);
  const fa = run(dir, '--for-approval');
  assert.equal(fa.code, 1);
  assert.match(fa.out, /1 \[ASSUMPTION\]/);
  assert.match(fa.out, /2 open question/);
  assert.equal(checkTz(dir, { forApproval: true }).problems.length, 2);
  const j = JSON.parse(run(dir, '--for-approval', '--json').out);
  assert.equal(j.ok, false);
  assert.equal(j.assumptions, 1);

  // "(none)" in section 9 is an empty section; English headings are accepted by number; HTML comments are ignored.
  dir = project({ 'tz/TZ.md': tz({ open: '- (none)' }).replace(/## (\d)\. [^\n]+/g, '## $1. Title') + '\n<!-- - R-777 [MVP] — hidden [ASSUMPTION] -->\n', 'tz/features.md': GOOD_F });
  assert.equal(run(dir, '--for-approval').code, 0);

  // No TZ → exit 2; no features.md → one clear problem.
  assert.equal(run(project({})).code, 2);
  dir = project({ 'tz/TZ.md': tz() });
  assert.match(checkTz(dir).problems.join('\n'), /features\.md is missing/);
  assert.equal(checkTz(dir).problems.length, 1);
});

test('[003-AC10] TZ template and client-TZ copy pass check tz structure', () => {
  const read = f => readFileSync(join(ROOT, 'templates', f), 'utf8');
  const t = read('TZ.md');
  assert.match(t, /^---\nstatus: draft\nversion: 0\.1\n---/);
  TITLES.forEach((title, i) => assert.ok(t.includes(`## ${i + 1}. ${title}`), `section ${i + 1}`));
  const dir = project({ 'tz/TZ.md': t, 'tz/features.md': read('features.md') });
  assert.deepEqual(checkTz(dir, { forApproval: true }).problems, [], 'the template as shipped is structurally valid');
  assert.equal(run(dir, '--for-approval').code, 0);
  const d = read('discovery.md');
  for (const h of ['Цель и метрика', 'Пользователи и роли', 'Сущности', 'Сценарии', 'Правила', 'Статусы и переходы', 'Интеграции', 'Нефункциональные', 'Чего НЕ делаем', 'Спросить клиента'])
    assert.match(d, new RegExp(`^## .*${h}`, 'm'), h);
});

test('[003-AC11] an assumption anywhere in the TZ blocks approval, not only one on a requirement line', () => {
  const check = opts => { const dir = project({ 'tz/TZ.md': tz(opts), 'tz/features.md': GOOD_F }); return { dir, draft: checkTz(dir), final: checkTz(dir, { forApproval: true }) }; };

  let r = check({ roles: '- **Барбер** — закрывает день [ASSUMPTION]\n- **Клиент** — записывается\n  сам, без регистрации [ASSUMPTION]' });
  assert.deepEqual(r.draft.problems, [], 'still fine for a draft');
  assert.equal(r.draft.assumptions, 2);
  assert.equal(r.final.problems.length, 1);
  assert.match(r.final.problems[0], /2 \[ASSUMPTION\]/);

  for (const mark of ['[assumption]', '[ASSUMPTION: со слов менеджера]']) assert.equal(check({ roles: `- **Барбер** — закрывает день ${mark}` }).final.problems.length, 1, mark);

  // A note wrapped onto the next line (or never closed) is still one assumption.
  for (const roles of ['- Барбер закрывает день [ASSUMPTION: со слов\n  менеджера]', '- Барбер закрывает день [ASSUMPTION: со слов менеджера']) {
    r = check({ roles });
    assert.deepEqual(r.draft.problems, [], roles);
    assert.equal(r.final.assumptions, 1, roles);
    assert.equal(r.final.problems.length, 1, roles);
    assert.equal(run(r.dir, '--for-approval').code, 1, roles);
  }
  r = check({ reqs: ['- R-001 [MVP] — a [ASSUMPTION: со слов\n  менеджера]', '- R-002 [later] — b (D: 1)'] });
  assert.deepEqual(r.draft.problems, [], 'a wrapped note on a requirement is a marker, not a missing source');
  assert.equal(r.final.assumptions, 1);
  assert.equal(check({ roles: '- [ASSUMPTIONS](x.md)' }).final.assumptions, 0, 'another word is not the marker');

  // Section 8 has to be empty even when its items carry no marker.
  for (const [assumed, n] of [['- Барбер закрывает день сам\n- Оплата на месте', 2], ['1. Оплата на месте', 1], ['Барбер закрывает день сам.', 1], ['| Допущение |\n|---|\n| Оплата на месте |', 1]]) {
    r = check({ assumed });
    assert.deepEqual(r.draft.problems, [], assumed);
    assert.equal(r.final.problems.length, 1, assumed);
    assert.match(r.final.problems[0], new RegExp(`^${n} item\\(s\\) in section 8`), assumed);
  }
  for (const assumed of ['(нет)', '- (none)', '', '<!-- [ASSUMPTION] пример -->\n(нет)']) assert.deepEqual(check({ assumed }).final.problems, [], `empty: ${assumed}`);

  // A marker in a section heading counts too; the heading of section 8 may carry it.
  const headed = n => { const dir = project({ 'tz/TZ.md': tz().replace(new RegExp(`(## ${n}\\. .*)`), '$1 [ASSUMPTION]'), 'tz/features.md': GOOD_F }); return checkTz(dir).assumptions; };
  assert.equal(headed(3), 1);
  assert.equal(headed(8), 0);

  // Sections 8 and 9 refer to requirements; such lines are not requirements themselves.
  r = check({ assumed: '- R-001: оплата на месте\n- R-002 — напоминания', open: '- R-001: какой срок?' });
  assert.deepEqual(r.draft.problems, []);
  assert.equal(r.final.problems.length, 2);

  // An assumption listed in section 8 as well is not counted twice under the marker.
  r = check({ reqs: ['- R-001 [MVP] — a [ASSUMPTION]', '- R-002 [later] — b (D: 1)'], assumed: '- R-001: a [ASSUMPTION]' });
  assert.equal(r.final.assumptions, 1);
  assert.equal(r.final.problems.length, 2);
  assert.match(run(r.dir).out, /assumptions: 1 · open questions: 0 · section 8: 1/);
  assert.equal(JSON.parse(run(r.dir, '--json').out).section8, 1);
});

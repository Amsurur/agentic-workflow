// Parser and checks for tz/TZ.md and tz/features.md (003-AC10, 003-AC11; format: specs/tz.md). No model.
import { join } from 'node:path';
import { readIf } from './artifacts.mjs';
import { parseFrontmatter } from './util.mjs';

const REQ_LINE = /^\s*[-*]\s+(R-\S*)(.*)$/;
const ID_OK = /^R-\d{3,}$/;
const NONE = /^[\s(（]*(нет|none|n\/a|-|—)[\s).）.]*$/i;

const ASSUMPTION = /\[ASSUMPTION\b/i; // no closing "]": a wrapped note ends on another line

const stripComments = text => text.replace(/<!--[\s\S]*?-->/g, m => m.replace(/[^\n]/g, ''));

const listItems = lines => lines.map(l => /^\s*(?:[-*]|\d+[.)])\s+(.*\S)\s*$/.exec(l)?.[1]).filter(x => x && !NONE.test(x));

/** Section 8 must be empty for approval: its list items, or 1 when it has any other text (prose, a table). */
function countAssumed(lines) {
  const items = listItems(lines).length;
  return items || (lines.some(l => l.trim() && !NONE.test(l.replace(/^\s*[-*]\s+/, '')) && !/^\s*([-*_]\s*){3,}$/.test(l)) ? 1 : 0);
}

/** assumptions = marked lines outside section 8; assumed = what section 8 lists (often the same ones, so they are not added up).
 *  @returns {{status, version, sections:Map<number,string[]>, requirements:object[], assumptions:number, assumed:number, openQuestions:string[]}} */
export function parseTz(text) {
  const fm = parseFrontmatter(text);
  const lines = stripComments(fm.body).split(/\r?\n/);
  const sections = new Map();
  let cur = null;
  const requirements = [];
  let assumptions = 0;
  for (const line of lines) {
    const h = /^##\s+(\d)\.(?:\s|$)/.exec(line);
    if (h) cur = Number(h[1]);
    else if (/^##\s/.test(line)) cur = null;
    if (cur !== 8 && ASSUMPTION.test(line)) assumptions++;
    if (h) { if (!sections.has(cur)) sections.set(cur, []); continue; }
    if (cur) sections.get(cur).push(line);
    const m = cur === 8 || cur === 9 ? null : REQ_LINE.exec(line); // there "- R-001: …" refers to a requirement, it isn't one
    if (m) {
      const rest = m[2];
      requirements.push({
        id: m[1], idOk: ID_OK.test(m[1]),
        priority: /\[(MVP|later)\]/.exec(rest)?.[1] ?? null,
        assumption: ASSUMPTION.test(rest),
        sourced: /\(D:\s*[^)\s][^)]*\)/.test(rest),
      });
    }
  }
  const openQuestions = listItems(sections.get(9) || []);
  return { status: fm.data.status || 'draft', version: fm.data.version || '', sections, requirements, assumptions, assumed: countAssumed(sections.get(8) || []), openQuestions };
}

/** Rows of the first table: [{feature, rids:string[], order}]; header and separator skipped. */
export function parseFeatures(text) {
  const rows = [];
  for (const l of stripComments(text || '').split(/\r?\n/)) {
    const t = l.trim();
    if (!t.startsWith('|')) { if (rows.length) break; continue; }
    rows.push(t.replace(/^\||\|$/g, '').split('|').map(c => c.trim()));
  }
  return rows.slice(2).filter(r => r[0] || r[1]).map(([feature = '', ids = '', order = '']) => ({
    feature, order, rids: ids.split(/[,;\s]+/).filter(x => /^R-/i.test(x)).map(x => x.toUpperCase()),
  }));
}

/** `tzText` overrides the file (the text about to be written). @returns {{missing:boolean, problems:string[], assumptions:number, openQuestions:number, section8:number}} */
export function checkTz(projectDir, { forApproval = false, tzText = readIf(join(projectDir, 'tz/TZ.md')) } = {}) {
  if (tzText === null) return { missing: true, problems: ['tz/TZ.md is missing'], assumptions: 0, openQuestions: 0, section8: 0 };
  const tz = parseTz(tzText);
  const problems = [];
  for (let n = 1; n <= 9; n++) if (!tz.sections.has(n)) problems.push(`section ${n} is missing (\`## ${n}. …\`)`);
  const seen = new Set();
  for (const r of tz.requirements) {
    if (!r.idOk) { problems.push(`${r.id}: wrong format (use R-NNN, e.g. R-001)`); continue; }
    if (seen.has(r.id)) problems.push(`${r.id}: duplicate requirement id`);
    seen.add(r.id);
    if (!r.priority) problems.push(`${r.id}: no priority ([MVP] or [later])`);
    if (!r.sourced && !r.assumption) problems.push(`${r.id}: no source (add \`(D: <discovery section>)\` or \`[ASSUMPTION]\`)`);
  }
  const featText = readIf(join(projectDir, 'tz/features.md'));
  if (featText === null) problems.push('tz/features.md is missing');
  else {
    const features = parseFeatures(featText);
    const inFeatures = new Set(features.flatMap(f => f.rids));
    for (const id of [...inFeatures]) if (!seen.has(id)) problems.push(`${id}: in features.md but not in the TZ`);
    for (const r of tz.requirements) if (r.idOk && r.priority === 'MVP' && !inFeatures.has(r.id)) problems.push(`${r.id}: MVP requirement with no feature in features.md`);
  }
  if (forApproval) {
    if (tz.assumptions) problems.push(`${tz.assumptions} [ASSUMPTION] left — confirm each with the client and replace it with a source (D: …)`);
    if (tz.assumed) problems.push(`${tz.assumed} item(s) in section 8 (assumptions) — once confirmed or dropped, remove them and leave "(нет)" / "(none)"`);
    if (tz.openQuestions.length) problems.push(`${tz.openQuestions.length} open question(s) in section 9 — answer them or move them out before approval`);
  }
  return { missing: false, problems, assumptions: tz.assumptions, openQuestions: tz.openQuestions.length, section8: tz.assumed };
}

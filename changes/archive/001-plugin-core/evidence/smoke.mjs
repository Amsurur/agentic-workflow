// Runs each hook exactly as hooks/hooks.json declares it (exec form, ${CLAUDE_PLUGIN_ROOT} substituted), in the sandbox.
import { readFileSync } from 'node:fs';
import { spawnSync, execFileSync } from 'node:child_process';
const [root, sb] = process.argv.slice(2);
const cfg = JSON.parse(readFileSync(`${root}/hooks/hooks.json`, 'utf8')).hooks;
const sh = (...a) => execFileSync('git', a, { cwd: sb }).toString().trim();
function fire(event, input, matcherValue) {
  const group = cfg[event].find(g => !g.matcher || !matcherValue || new RegExp(`^(${g.matcher})$`).test(matcherValue));
  const h = group.hooks[0];
  const args = h.args.map(a => a.replaceAll('${CLAUDE_PLUGIN_ROOT}', root));
  const t0 = Date.now();
  const r = spawnSync(h.command, args, { input: JSON.stringify({ session_id: 'smoke', cwd: sb, hook_event_name: event, ...input }), env: { ...process.env, CLAUDE_PROJECT_DIR: sb, CLAUDE_PLUGIN_ROOT: root }, encoding: 'utf8' });
  console.log(`\n### ${event}${matcherValue ? ` [${matcherValue}]` : ''} · exit ${r.status} · ${Date.now() - t0} ms · branch ${sh('rev-parse', '--abbrev-ref', 'HEAD')}`);
  console.log(r.stdout.trim() || '(no output → allowed)');
}
// 1. source gate on main
fire('PreToolUse', { tool_name: 'Write', tool_input: { file_path: `${sb}/src/a.ts`, content: 'export const a = 1;' } }, 'Write');
// 2. fix branch allowed
sh('checkout', '-q', '-b', 'fix/typo');
fire('PreToolUse', { tool_name: 'Write', tool_input: { file_path: `${sb}/src/a.ts`, content: 'x' } }, 'Write');
fire('SessionStart', { source: 'startup' }, 'startup');
// 3. feature branch with approved plan, T1 done, T2 open
sh('checkout', '-q', 'main'); sh('checkout', '-q', '-b', 'work/2026-10-18-003-online-booking');
const dir = `${sb}/changes/003-online-booking`;
execFileSync('mkdir', ['-p', dir]);
const plan = `---\nstatus: approved\nchange: "003"\n---\n\n# 003 — Plan\n\n## Tasks\n- [x] T1 — parse slots · AC: 003-AC1 · files: src/slots.ts\n- [ ] T2 — handle taken slot · AC: 003-AC2 · files: src/booking.ts\n\n## Coverage matrix\n| AC | Task | Proven by |\n|---|---|---|\n| 003-AC1 | T1 | test \`[003-AC1] parses\` |\n| 003-AC2 | T2 | test \`[003-AC2] slot taken\` |\n\n## Log\n- created\n`;
const spec = `---\nstatus: approved\n---\n\n# 003\n\n## Acceptance criteria\n- 003-AC1 — WHEN slots load, THE SYSTEM SHALL list them. · R: R-007\n- 003-AC2 — IF the slot is taken, THEN THE SYSTEM SHALL show "This time is already taken". · R: R-007\n\n## Log\n- created\n`;
import('node:fs').then(fs => {
  fs.writeFileSync(`${dir}/spec.md`, spec);
  // AC18: the agent tries to approve its own draft plan, then the user approves.
  fs.writeFileSync(`${dir}/plan.md`, plan.replace('status: approved', 'status: draft'));
  const selfApprove = { tool_name: 'Edit', tool_input: { file_path: `${dir}/plan.md`, old_string: 'status: draft', new_string: 'status: approved' } };
  fire('PreToolUse', selfApprove, 'Edit');
  fire('PreToolUse', { tool_name: 'Write', tool_input: { file_path: `${sb}/src/booking.ts`, content: 'x' } }, 'Write');
  fire('UserPromptSubmit', { prompt: 'читал план — утверждаю, go' });
  fire('PreToolUse', selfApprove, 'Edit');
  fs.writeFileSync(`${dir}/plan.md`, plan); // the agent applies the allowed edit
  fire('SessionStart', { source: 'compact' }, 'compact');
  fire('PreToolUse', { tool_name: 'Edit', tool_input: { file_path: `${dir}/spec.md`, old_string: 'list them', new_string: 'list and sort them' } }, 'Edit');
  fire('PreToolUse', { tool_name: 'Edit', tool_input: { file_path: `${dir}/plan.md`, old_string: '- [ ] T2 —', new_string: '- [x] T2 —' } }, 'Edit');
  fire('PreToolUse', { tool_name: 'Write', tool_input: { file_path: `${sb}/.env`, content: 'SECRET=1' } }, 'Write');
  fire('Stop', { stop_hook_active: false, last_assistant_message: 'All done, everything works!' });
  fire('Stop', { stop_hook_active: false, last_assistant_message: '| AC | Status |\n...\n## Not done\n- T2 — waiting for the API' });
  fire('SubagentStop', { stop_hook_active: false, agent_type: 'implementer', last_assistant_message: 'Implemented T1.' });
  fire('UserPromptSubmit', { prompt: 'нет, не так — слот должен обновляться сразу' });
  fire('PreToolUse', { tool_name: 'Write', tool_input: { file_path: `${sb}/workflow.config.json`, content: '{' } }, 'Write');
  const a = spawnSync('node', [`${root}/scripts/check.mjs`, 'analyze', '003', '--dir', sb], { encoding: 'utf8' });
  console.log(`\n### analyze 003 · exit ${a.status}\n${a.stdout.trim()}`);
  const e = spawnSync('node', [`${root}/scripts/check.mjs`, 'evidence', '003', '--dir', sb], { encoding: 'utf8' });
  console.log(`\n### evidence-check 003 · exit ${e.status}\n${e.stdout.trim()}`);
  console.log('\n### .workflow/log.jsonl'); console.log(fs.readFileSync(`${sb}/.workflow/log.jsonl`, 'utf8').trim());
});

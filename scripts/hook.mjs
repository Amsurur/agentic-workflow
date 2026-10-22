#!/usr/bin/env node
// The one hook entry point: `node scripts/hook.mjs <Event>` (wired in hooks/hooks.json).
// Reads Claude Code's JSON from stdin, asks lib/ for a decision, prints the answer.
// Fails open (ADR-0014): any crash is logged (only in workflow projects) and the action proceeds.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadConfig, CONFIG_FILE } from './lib/config.mjs';
import { logEvent, toRel, branchInfo } from './lib/util.mjs';
import { decidePreToolUse, decideStop, wrapTestCommand } from './lib/gates.mjs';
import { sessionState } from './lib/state.mjs';
import { detectCorrection, detectApproval } from './lib/prompts.mjs';
import { APPROVALS_FILE } from './lib/gates.mjs';

const HANDLERS = {
  // Before Bash: wrap the test command. Before Write / Edit / MultiEdit / NotebookEdit: protected paths, frozen artifacts, source gate.
  PreToolUse(input, ctx) {
    if (input.tool_name === 'Bash') { // test command → output filter; no permissionDecision, the user's settings still apply (ADR-0041)
      const updatedInput = wrapTestCommand(input, ctx);
      return updatedInput ? { stdout: JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', updatedInput } }) } : null;
    }
    const d = decidePreToolUse(input, ctx);
    if (d.decision !== 'deny') return null;
    const file = input.tool_input?.file_path || input.tool_input?.notebook_path;
    return {
      stdout: JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: d.reason } }),
      log: { rule: d.rule, decision: 'deny', change: d.change, detail: `${input.tool_name} ${toRel(ctx.projectDir, file) ?? '(outside project)'}` },
    };
  },
  // The agent wants to end its turn: no silent ending with open tasks; an S fix that grew into M.
  Stop: (input, ctx) => stopAnswer({ ...input, hook_event_name: 'Stop' }, ctx),
  SubagentStop: (input, ctx) => stopAnswer({ ...input, hook_event_name: 'SubagentStop' }, ctx),
  // startup | resume | clear | compact: re-inject where we are.
  SessionStart: (input, ctx) => ({ stdout: sessionState(input, ctx) + '\n' }),
  // The user sent a message: log likely corrections. Never changes or blocks the prompt.
  // An explicit approval is remembered (session + time) so the agent may set a document to approved (001-AC18).
  UserPromptSubmit(input, ctx) {
    const change = branchInfo(ctx.projectDir, ctx.config).change;
    if (detectApproval(input.prompt)) {
      const file = join(ctx.projectDir, APPROVALS_FILE);
      mkdirSync(join(file, '..'), { recursive: true });
      writeFileSync(file, JSON.stringify({ session_id: input.session_id ?? null, ts: Date.now() }));
      logEvent(ctx.projectDir, { event: 'UserPromptSubmit', source: 'user', rule: 'approval', decision: 'recorded', change });
    }
    const hit = detectCorrection(input.prompt);
    return hit ? { log: { source: 'auto', rule: 'correction', pattern: hit.pattern, change, detail: hit.excerpt } } : null;
  },
};

function stopAnswer(input, ctx) {
  const d = decideStop(input, ctx);
  if (d.decision !== 'block') return null;
  return { stdout: JSON.stringify({ decision: 'block', reason: d.reason }), log: { rule: d.rule, decision: 'block', change: d.change, detail: d.detail } };
}

const readStdin = () => new Promise(res => {
  let data = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', c => (data += c));
  process.stdin.on('end', () => res(data));
  process.stdin.on('error', () => res(data));
});

const event = process.argv[2];
let projectDir = process.env.CLAUDE_PROJECT_DIR || process.cwd();
try {
  const handler = HANDLERS[event];
  if (!handler) throw new Error(`unknown hook event: ${event}`);
  const input = JSON.parse((await readStdin()) || '{}');
  projectDir = process.env.CLAUDE_PROJECT_DIR || input.cwd || projectDir;
  const { config, errors } = loadConfig(projectDir);
  if (config || errors.length) { // a project without workflow.config.json: the plugin stays silent
    const result = (config || event === 'SessionStart') ? handler(input, { projectDir, config, errors }) : null;
    if (result?.log) logEvent(projectDir, { event, ...result.log });
    if (result?.stdout) process.stdout.write(result.stdout);
  }
} catch (e) {
  if (existsSync(join(projectDir, CONFIG_FILE))) {
    const home = process.env.HOME;
    let detail = String(e?.stack || e).split(projectDir).join('<project>');
    if (home) detail = detail.split(home).join('~');
    logEvent(projectDir, { event: 'hook-error', hook: event, decision: 'allow', detail: detail.slice(0, 500) });
  }
}
process.exitCode = 0;

#!/usr/bin/env node
// PreToolUse: protected paths, frozen approved artifacts, source gate (ADR-0014).
import { runHook } from '../lib/hook.mjs';
import { decidePreToolUse } from '../lib/gates.mjs';
import { toRel } from '../lib/paths.mjs';

runHook('PreToolUse', (input, ctx) => {
  if (!ctx.config) return null;
  const d = decidePreToolUse(input, ctx);
  if (d.decision !== 'deny') return null;
  return {
    stdout: JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: d.reason } }),
    log: { rule: d.rule, decision: 'deny', change: d.change, detail: `${input.tool_name} ${toRel(ctx.projectDir, input.tool_input?.file_path) ?? '(outside project)'}` },
  };
});

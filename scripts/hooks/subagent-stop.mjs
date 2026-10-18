#!/usr/bin/env node
// SubagentStop: no silent ending with open tasks; S fix that grew into M (ADR-0009, ADR-0014, ADR-0026).
import { runHook } from '../lib/hook.mjs';
import { decideStop } from '../lib/gates.mjs';

runHook('SubagentStop', (input, ctx) => {
  if (!ctx.config) return null;
  const d = decideStop({ ...input, hook_event_name: 'SubagentStop' }, ctx);
  if (d.decision !== 'block') return null;
  return {
    stdout: JSON.stringify({ decision: 'block', reason: d.reason }),
    log: { rule: d.rule, decision: 'block', change: d.change, detail: input.agent_type ? `agent ${input.agent_type}` : undefined },
  };
});

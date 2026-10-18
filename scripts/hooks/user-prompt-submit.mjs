#!/usr/bin/env node
// UserPromptSubmit: log likely corrections with source "auto" (ADR-0023). Never changes or blocks the prompt.
import { runHook } from '../lib/hook.mjs';
import { detectCorrection } from '../lib/corrections.mjs';

runHook('UserPromptSubmit', (input, ctx) => {
  if (!ctx.config) return null;
  const hit = detectCorrection(input.prompt);
  return hit ? { log: { source: 'auto', rule: 'correction', pattern: hit.pattern, detail: hit.excerpt } } : null;
});

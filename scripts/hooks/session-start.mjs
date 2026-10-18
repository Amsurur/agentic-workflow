#!/usr/bin/env node
// SessionStart (startup | resume | clear | compact): re-inject where we are (ADR-0008).
import { runHook } from '../lib/hook.mjs';
import { sessionState } from '../lib/state.mjs';

runHook('SessionStart', (input, ctx) => ({ stdout: sessionState(input, ctx) + '\n' }));

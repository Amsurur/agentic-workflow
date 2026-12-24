import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync, execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decidePreToolUse, wrapTestCommand } from '../../scripts/lib/gates.mjs';
import { loadConfig } from '../../scripts/lib/config.mjs';
import { makeRepo, BASE_CONFIG } from './helpers.mjs';

const FILTER = fileURLToPath(new URL('../../scripts/test-filter.mjs', import.meta.url));
const HOOK = fileURLToPath(new URL('../../scripts/hook.mjs', import.meta.url));
const tmp = mkdtempSync(join(tmpdir(), 'aw-filter-'));
// Portable stand-in for a test runner (no cat / sh syntax): prints a file, optionally a line to stderr, exits with a code.
const PRINT = join(tmp, 'print.mjs');
writeFileSync(PRINT, `import { readFileSync } from 'node:fs';
const [file, code, err] = process.argv.slice(2);
process.stdout.write(readFileSync(file));
if (err) console.error(err);
process.exitCode = Number(code);
`);
const slash = p => p.replaceAll('\\', '/');
const printCmd = (file, code, err = '') => `node "${slash(PRINT)}" "${slash(file)}" ${code} ${err}`.trim();
// Runs the filter on a command that prints `text` and exits with `code`.
function filtered(name, text, code = 0) {
  const f = join(tmp, name);
  writeFileSync(f, text);
  const r = spawnSync(process.execPath, [FILTER, '--', printCmd(f, code)], { encoding: 'utf8' });
  return { out: r.stdout, code: r.status };
}

const VITEST_FAIL = `
 RUN  v2.1.0 /app

 ✓ src/a.test.ts (2 tests) 3ms
 ❯ src/b.test.ts (3 tests | 1 failed) 8ms
   × b > rejects a taken slot 4ms
     → expected 'free' to be 'taken'

⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  src/b.test.ts > b > rejects a taken slot
AssertionError: expected 'free' to be 'taken'
 ❯ src/b.test.ts:12:20

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯

 Test Files  1 failed | 1 passed (2)
      Tests  1 failed | 4 passed (5)
   Duration  1.2s
`;
const VITEST_OK = ` RUN  v2.1.0 /app\n\n ✓ src/a.test.ts (2 tests) 3ms\n\n Test Files  2 passed (2)\n      Tests  5 passed (5)\n   Duration  1.2s\n`;
const JEST_FAIL = `PASS src/a.test.js
FAIL src/b.test.js
  ● booking › rejects a taken slot

    expect(received).toBe(expected)

    Expected: "taken"
    Received: "free"

      at Object.<anonymous> (src/b.test.js:5:20)

Test Suites: 1 failed, 1 passed, 2 total
Tests:       1 failed, 4 passed, 5 total
Snapshots:   0 total
Time:        1.1 s
`;
const SPEC_FAIL = `✔ good one (0.4ms)
✖ bad one (0.6ms)
✔ good two (0.07ms)
ℹ tests 3
ℹ suites 0
ℹ pass 2
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 71.2

✖ failing tests:

test at f.test.mjs:2:26
✖ bad one (0.6ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:

  1 !== 2
`;
const TAP_FAIL = `TAP version 13
# Subtest: good one
ok 1 - good one
  ---
  duration_ms: 0.4
  ...
# Subtest: bad one
not ok 2 - bad one
  ---
  error: |-
    Expected values to be strictly equal:
    1 !== 2
  ...
1..2
# tests 2
# pass 1
# fail 1
# duration_ms 62.1
`;
const PW_FAIL = `Running 3 tests using 1 worker

  ✓  1 [chromium] › e2e/a.spec.ts:3:5 › opens the page (1.0s)
  ✘  2 [chromium] › e2e/a.spec.ts:8:5 › books a slot (2.0s)


  1) [chromium] › e2e/a.spec.ts:8:5 › books a slot ──────────────────

    Error: expect(locator).toHaveText(expected)

    Expected: "Booked"
    Received: "Free"

      at e2e/a.spec.ts:10:30

  1 failed
    [chromium] › e2e/a.spec.ts:8:5 › books a slot
  2 passed (4.0s)
`;

test('[003-AC6] filter keeps failures and summary for vitest, jest, node:test, playwright with the exit code', () => {
  let r = filtered('v.txt', VITEST_FAIL, 1);
  assert.equal(r.code, 1);
  assert.match(r.out, /FAIL  src\/b\.test\.ts > b > rejects a taken slot/);
  assert.match(r.out, /expected 'free' to be 'taken'/);
  assert.match(r.out, /Tests {2}1 failed \| 4 passed/);
  assert.doesNotMatch(r.out, /a\.test\.ts \(2 tests\)/);
  assert.doesNotMatch(r.out, /RUN/);

  r = filtered('j.txt', JEST_FAIL, 1);
  assert.equal(r.code, 1);
  assert.match(r.out, /● booking › rejects a taken slot/);
  assert.match(r.out, /Received: "free"/);
  assert.match(r.out, /Tests: {7}1 failed, 4 passed, 5 total/);
  assert.doesNotMatch(r.out, /PASS src/);

  r = filtered('s.txt', SPEC_FAIL, 1);
  assert.equal(r.code, 1);
  assert.match(r.out, /✖ bad one/);
  assert.match(r.out, /1 !== 2/);
  assert.match(r.out, /ℹ pass 2/);
  assert.doesNotMatch(r.out, /good one/);

  r = filtered('t.txt', TAP_FAIL, 1);
  assert.equal(r.code, 1);
  assert.match(r.out, /not ok 2 - bad one/);
  assert.match(r.out, /1 !== 2/);
  assert.match(r.out, /# fail 1/);
  assert.doesNotMatch(r.out, /good one/);

  r = filtered('p.txt', PW_FAIL, 1);
  assert.equal(r.code, 1);
  assert.match(r.out, /1\) \[chromium\] › e2e\/a\.spec\.ts:8:5 › books a slot/);
  assert.match(r.out, /Received: "Free"/);
  assert.match(r.out, /2 passed \(4\.0s\)/);
  assert.doesNotMatch(r.out, /opens the page/);

  // Green runs: just the summary, exit code 0.
  r = filtered('vok.txt', VITEST_OK, 0);
  assert.equal(r.code, 0);
  assert.match(r.out, /Tests {2}5 passed \(5\)/);
  assert.doesNotMatch(r.out, /a\.test\.ts/);
});

test('[003-AC7] unknown output and failures without parsed tests pass through; other commands untouched', () => {
  const noise = 'hello\nsome custom runner\n3 things went fine\n';
  let r = filtered('u.txt', noise, 0);
  assert.equal(r.out, noise);
  r = filtered('u2.txt', noise, 3);
  assert.equal(r.out, noise);
  assert.equal(r.code, 3);
  // Recognised summary, non-zero exit, but no failure block (e.g. a crash after the run): everything is shown.
  const crash = VITEST_OK + 'Error: coverage threshold not met\n';
  r = filtered('c.txt', crash, 1);
  assert.equal(r.out, crash);
  assert.equal(r.code, 1);
  // stderr is captured too.
  const f = join(tmp, 'out.txt');
  writeFileSync(f, 'out\n');
  r = spawnSync(process.execPath, [FILTER, '--', printCmd(f, 2, 'err')], { encoding: 'utf8' });
  assert.equal(r.status, 2);
  assert.match(r.stdout, /out/);
  assert.match(r.stdout, /err/);
});

const cfg = { ...BASE_CONFIG, commands: { test: 'npm run test', test_one: 'npx vitest run {file}' } };
const bash = (dir, command, extra = {}) => ({ session_id: 's1', tool_name: 'Bash', tool_input: { command, description: 'x' }, ...extra });
const ROOT = fileURLToPath(new URL('../..', import.meta.url)).replace(/[\\/]$/, '');
const unquoted = command => command.replace(/^node '([^']*)' --/, 'node $1 --'); // a path with spaces, Cyrillic or backslashes is quoted
const wrap = (dir, command) => wrapTestCommand(bash(dir, command), { projectDir: dir, config: loadConfig(dir).config });

test('[003-AC6] Bash hook wraps exactly commands.test and commands.test_one with one safe argument', () => {
  const dir = makeRepo({ branch: 'main', config: cfg });
  const w = wrap(dir, '  npm run test ');
  assert.equal(unquoted(w.command), `node ${process.env.CLAUDE_PLUGIN_ROOT || ROOT}/scripts/test-filter.mjs -- npm run test`);
  assert.equal(w.description, 'x', 'the rest of tool_input is kept');
  assert.match(unquoted(wrap(dir, 'npx vitest run src/a.test.ts').command), /test-filter\.mjs -- npx vitest run src\/a\.test\.ts$/);
  assert.match(wrap(dir, 'npx vitest run @scope/a-b+c.ts').command, /-- npx vitest run/);
  for (const c of ['npm run build', 'npm run test -- --watch', 'npx vitest run', 'npx vitest run a.ts b.ts', 'npx vitest run a.ts; rm -rf /',
    'npx vitest run $(whoami)', 'npx vitest run `id`', 'npx vitest run a.ts && echo', 'npx vitest run "a b"', 'npm run test | cat', 'npx vitest run ../../etc/pass wd>x',
    `node ${ROOT}/scripts/test-filter.mjs -- npm run test`]) {
    assert.equal(wrap(dir, c), null, c);
  }
  assert.equal(wrapTestCommand({ tool_name: 'Write', tool_input: { command: 'npm run test' } }, { projectDir: dir, config: loadConfig(dir).config }), null);
  assert.equal(wrapTestCommand(bash(dir, 'npm run test'), { projectDir: dir, config: null }), null);
  assert.equal(wrapTestCommand({ tool_name: 'Bash', tool_input: {} }, { projectDir: dir, config: loadConfig(dir).config }), null);
  // Not a permission decision and not a deny for Bash.
  assert.equal(decidePreToolUse(bash(dir, 'npm run test'), { projectDir: dir, config: loadConfig(dir).config }).decision, 'allow');
});

test('[003-AC6] hook.mjs answers updatedInput without permissionDecision; silent otherwise', () => {
  const dir = makeRepo({ branch: 'main', config: cfg });
  const run = command => spawnSync(process.execPath, [HOOK, 'PreToolUse'],
    { input: JSON.stringify({ cwd: dir, session_id: 's1', hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command, timeout: 5000 } }), env: { ...process.env, CLAUDE_PROJECT_DIR: dir }, encoding: 'utf8' });
  const out = JSON.parse(run('npm run test').stdout);
  assert.equal(out.hookSpecificOutput.hookEventName, 'PreToolUse');
  assert.equal('permissionDecision' in out.hookSpecificOutput, false);
  assert.match(unquoted(out.hookSpecificOutput.updatedInput.command), /test-filter\.mjs -- npm run test$/);
  assert.equal(out.hookSpecificOutput.updatedInput.timeout, 5000);
  assert.equal(run('git status').stdout, '');
  const hooks = JSON.parse(readFileSync(join(ROOT, 'hooks/hooks.json'), 'utf8'));
  assert.ok(hooks.hooks.PreToolUse.some(h => h.matcher.split('|').includes('Bash')), 'Bash matcher wired');
});

// The shell Claude Code's Bash tool uses: Git Bash on Windows, sh elsewhere.
function userShell() {
  if (process.platform !== 'win32') return '/bin/sh';
  const core = execFileSync('git', ['--exec-path'], { encoding: 'utf8' }).trim(); // <Git>/mingw64/libexec/git-core
  return join(core, '../../../bin/bash.exe');
}

test('[003-AC6] the wrapped command behaves in the shell exactly like the original one', () => {
  const shell = userShell();
  assert.ok(existsSync(shell), shell);
  const test = 'MODE=ci ./run-tests.sh'; // an env prefix and a relative script: valid in bash, not in cmd.exe
  const dir = makeRepo({ branch: 'main', config: { ...cfg, commands: { test } }, base: { 'run-tests.sh': '#!/bin/sh\necho "mode=$MODE"\nexit 3\n' } });
  if (process.platform !== 'win32') execFileSync('chmod', ['+x', join(dir, 'run-tests.sh')]);
  const sh = command => { const r = spawnSync(shell, ['-c', command], { cwd: dir, encoding: 'utf8', env: { ...process.env, SHELL: shell } }); return { code: r.status, out: r.stdout }; };
  assert.deepEqual(sh(test), { code: 3, out: 'mode=ci\n' }, 'original');
  assert.deepEqual(sh(wrap(dir, test).command), { code: 3, out: 'mode=ci\n' }, 'wrapped');
});

// Reading the user's prompts (UserPromptSubmit): corrections (ADR-0023) and approvals (ADR-0001, 001-AC18).
// Corrections are heuristic by design.
// Hits are logged as `source: auto` and confirmed or deleted at the retro, so a false positive costs one click, not a wrong rule.
const L = '\\p{L}';
const word = s => new RegExp(`(?<!${L})${s}(?!${L})`, 'iu');

export const PATTERNS = [
  ['нет-не-так', word('нет,?\\s+не\\s+так')],
  ['я-же-говорил', word('я\\s+же\\s+(говорил|говорила|сказал|сказала|просил|просила)')],
  ['не-то', word('(это\\s+)?не\\s+то(\\s*,|\\s+что|\\s*!|\\s*\\.|\\s*$)')],
  ['wrong', word('wrong')],
  ['i-said', word('i\\s+(said|told you)')],
];

// Likely secrets never reach the committed log.
const SECRET = /\b(?:sk-|ghp_|gho_|github_pat_|xox[abprs]-|AKIA)[A-Za-z0-9_-]{6,}|\b[A-Za-z0-9_+/=-]{32,}\b/g;
export const redact = text => String(text).replace(SECRET, '[redacted]');

const PASTED = /<pasted_content id="[^"]*">[\s\S]*?<\/pasted_content id="[^"]*">/g;

/** @returns {{pattern: string, excerpt: string} | null} */
export function detectCorrection(prompt) {
  const text = String(prompt || '').replace(PASTED, ' ');
  for (const [name, re] of PATTERNS) {
    const m = re.exec(text);
    if (m) {
      const start = Math.max(0, m.index - 40);
      return { pattern: name, excerpt: redact(text.slice(start, start + 200)).replace(/\s+/g, ' ').trim() };
    }
  }
  return null;
}

// An explicit approval from the user. Plain "go" counts: it is how this user approves (accepted risk, see specs/gates.md).
const APPROVE_WORDS = '(утверждаю|утверждено|утвердил|утвердила|approve|approved|lgtm|go)';
const APPROVAL = new RegExp(`(?<!${L})${APPROVE_WORDS}(?!${L})`, 'iu');
const NEGATED = new RegExp(`(?<!${L})(не|not|don't|do not)\\s+${APPROVE_WORDS}(?!${L})`, 'iu');

export function detectApproval(prompt) {
  const text = String(prompt || '').replace(PASTED, ' ');
  return APPROVAL.test(text) && !NEGATED.test(text);
}

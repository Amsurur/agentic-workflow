// Reading the user's prompts (UserPromptSubmit): corrections (ADR-0023). Heuristic by design.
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

const PASTED = /<pasted_content id="[^"]*">[\s\S]*?<\/pasted_content id="[^"]*">/g;

/** @returns {{pattern: string, excerpt: string} | null} */
export function detectCorrection(prompt) {
  const text = String(prompt || '').replace(PASTED, ' ');
  for (const [name, re] of PATTERNS) {
    const m = re.exec(text);
    if (m) {
      const start = Math.max(0, m.index - 40);
      return { pattern: name, excerpt: text.slice(start, start + 200).replace(/\s+/g, ' ').trim() };
    }
  }
  return null;
}

/** Tokenize Pinglish losslessly: joining token text reproduces the input. */

export type RawTokenType = 'word' | 'space' | 'newline' | 'hyphen' | 'punct' | 'number' | 'raw' | 'literal';

export interface RawToken {
  type: RawTokenType;
  text: string;
}

const L = "A-Za-zÀ-ÖØ-öø-ž";
const TOKEN_RE = new RegExp(
  [
    '(`[^`]*`?)', // 1 literal: `WhatsApp` passes through
    '([\\u0600-\\u06FF\\u200C]+)', // 2 existing Persian text
    `([${L}]+(?:['’][${L}]+)*)`, // 3 word (an internal apostrophe represents ع)
    '(\\d+(?:[.,]\\d+)*)', // 4 number
    '([ \\t\\u00A0]+)', // 5 horizontal space
    '(\\r?\\n)', // 6 line break
    '(-+)', // 7 hyphen
    '([\\s\\S])', // 8 any other character
  ].join('|'),
  'gu',
);

const TYPES: RawTokenType[] = ['literal', 'raw', 'word', 'number', 'space', 'newline', 'hyphen', 'punct'];

export function tokenize(input: string): RawToken[] {
  const out: RawToken[] = [];
  for (const m of input.matchAll(TOKEN_RE)) {
    const idx = m.slice(1).findIndex((g) => g !== undefined);
    out.push({ type: TYPES[idx], text: m[0] });
  }
  return out;
}

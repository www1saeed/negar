/** Zerlegt freien Pinglish-Text in Rohtokens (verlustfrei: concat(text) === input). */

export type RawTokenType = 'word' | 'space' | 'newline' | 'hyphen' | 'punct' | 'number' | 'raw' | 'literal';

export interface RawToken {
  type: RawTokenType;
  text: string;
}

const L = "A-Za-zÀ-ÖØ-öø-ž";
const TOKEN_RE = new RegExp(
  [
    '(`[^`]*`?)', // 1 literal: `WhatsApp` bleibt unverändert
    '([\\u0600-\\u06FF\\u200C]+)', // 2 bereits persischer Text
    `([${L}]+(?:['’][${L}]+)*)`, // 3 Wort (Apostroph nur im Wort = ع)
    '(\\d+(?:[.,]\\d+)*)', // 4 Zahl
    '([ \\t\\u00A0]+)', // 5 horizontaler Leerraum
    '(\\r?\\n)', // 6 Zeilenumbruch
    '(-+)', // 7 Bindestrich
    '([\\s\\S])', // 8 sonstiges Zeichen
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

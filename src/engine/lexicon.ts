import { canonical } from './canonical';
import type { Dictionary } from './dictionary';
import { LEXICON_SOURCE } from './lexiconData';
import { ZWNJ } from './orthography';

export interface LexEntry {
  fa: string;
  alts: string[];
  /** Found only through the dictionary, not in the curated lexicon (noun stem analysis). */
  fromDict?: boolean;
}

export type Lexicon = Map<string, LexEntry>;

/**
 * Engine lookup interface. The user can mark a correction as a stem,
 * keyed by canonical Pinglish, for reuse in longer words that share the prefix
 * (tarah → طراح ⇒ tarahi → طراحی).
 */
export interface LexLookup {
  get(key: string): LexEntry | undefined;
  stems?: ReadonlyMap<string, string>;
  /** Optional dictionary for consonant-skeleton lookup. */
  dict?: Dictionary | null;
}

/** Give learned stems priority over the underlying lexicon. */
export function withStems(lex: LexLookup, stems: ReadonlyMap<string, string>): LexLookup {
  return {
    stems,
    dict: lex.dict,
    get: (key) => {
      const fa = stems.get(key);
      return fa !== undefined ? { fa, alts: [] } : lex.get(key);
    },
  };
}

/** Parse lines of the form "a,b = fa | alt" into canonical keys. */
export function parseLexicon(source: string): Lexicon {
  const lex: Lexicon = new Map();
  for (const rawLine of source.split('\n')) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq < 0) continue;
    const keys = line.slice(0, eq).split(',').map((k) => canonical(k.trim())).filter(Boolean);
    const values = line
      .slice(eq + 1)
      .split('|')
      .map((v) => v.trim().replace(/\\u200C/gi, ZWNJ))
      .filter(Boolean);
    if (!values.length) continue;
    const [fa, ...alts] = values;
    for (const key of keys) {
      const existing = lex.get(key);
      if (existing) {
        // Later entries only add alternatives.
        for (const v of values) if (v !== existing.fa && !existing.alts.includes(v)) existing.alts.push(v);
      } else {
        lex.set(key, { fa, alts: [...alts] });
      }
    }
  }
  return lex;
}

export const DEFAULT_LEXICON: Lexicon = parseLexicon(LEXICON_SOURCE);

/** Attach a dictionary without mutating the underlying lexicon. */
export function withDictionary(lex: LexLookup, dict: Dictionary | null): LexLookup {
  return { get: (key) => lex.get(key), stems: lex.stems, dict };
}

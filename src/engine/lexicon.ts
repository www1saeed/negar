import { canonical } from './canonical';
import type { Dictionary } from './dictionary';
import { LEXICON_SOURCE } from './lexiconData';
import { ZWNJ } from './orthography';

export interface LexEntry {
  fa: string;
  alts: string[];
}

export type Lexicon = Map<string, LexEntry>;

/**
 * Was die Engine vom Lexikon braucht. `stems` sind vom Nutzer als Wortstamm
 * markierte Korrekturen (kanonischer Schlüssel → persisch); sie gelten auch
 * für längere Wörter mit gleichem Anfang (tarah → طراح ⇒ tarahi → طراحی).
 */
export interface LexLookup {
  get(key: string): LexEntry | undefined;
  stems?: ReadonlyMap<string, string>;
  /** Großes Wörterbuch für die Konsonanten-Skelett-Suche (optional). */
  dict?: Dictionary | null;
}

/** Legt gelernte Wortstämme über das Lexikon (Stämme haben Vorrang). */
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

/** Parst das Zeilenformat "a,b = fa | alt" in eine Map kanonischer Schlüssel. */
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
        // spätere Einträge ergänzen nur Alternativen
        for (const v of values) if (v !== existing.fa && !existing.alts.includes(v)) existing.alts.push(v);
      } else {
        lex.set(key, { fa, alts: [...alts] });
      }
    }
  }
  return lex;
}

export const DEFAULT_LEXICON: Lexicon = parseLexicon(LEXICON_SOURCE);

/** Lexikon mit angehängtem Wörterbuch (das Lexikon selbst bleibt unverändert). */
export function withDictionary(lex: LexLookup, dict: Dictionary | null): LexLookup {
  return { get: (key) => lex.get(key), stems: lex.stems, dict };
}

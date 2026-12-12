/**
 * Wortpaare (Bigramme) als Entscheidungshilfe zwischen den Kandidaten eines Wortes.
 *
 * Die Paare stammen aus den persischen Sätzen von Mozilla Common Voice (CC0) und werden als
 * Indizes in die Wortliste des Wörterbuchs gespeichert (siehe scripts/build-pairs.mjs).
 */
import { DICTIONARY_WORDS } from './dictionaryData';
import { WORD_PAIRS, WORD_PAIRS_DICTIONARY } from './pairData';

let pairSet: Set<string> | null = null;

/** Wortliste in der Reihenfolge des Build-Skripts: Zeilen, Duplikate nur einmal. */
function dictionaryWords(): string[] {
  const words: string[] = [];
  const seen = new Set<string>();
  for (const line of DICTIONARY_WORDS.split('\n')) {
    const w = line.trim();
    if (w && !seen.has(w)) {
      seen.add(w);
      words.push(w);
    }
  }
  return words;
}

/** Fingerabdruck der Wortliste (FNV-1a, wie in scripts/build-pairs.mjs). */
export function dictionaryFingerprint(words: string[] = dictionaryWords()): string {
  const text = words.join('\n');
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `${words.length}:${h.toString(36)}`;
}

/** Passen die Paar-Indizes noch zur Wortliste? Sonst zeigten sie auf falsche Wörter. */
export function pairsMatchDictionary(): boolean {
  return dictionaryFingerprint() === WORD_PAIRS_DICTIONARY;
}

/** Alle bekannten Paare als „wort1 wort2“ (einmal aufgebaut, dann zwischengespeichert). */
function pairs(): Set<string> {
  if (pairSet) return pairSet;
  const words = dictionaryWords();
  pairSet = new Set();
  // veraltete Paare (Wortliste neu erzeugt, Paare nicht): lieber keine als falsche
  if (dictionaryFingerprint(words) !== WORD_PAIRS_DICTIONARY) return pairSet;
  for (const p of WORD_PAIRS.split(' ')) {
    const [a, b] = p.split(',');
    const wa = words[parseInt(a, 36)];
    const wb = words[parseInt(b, 36)];
    if (wa && wb) pairSet.add(wa + ' ' + wb);
  }
  return pairSet;
}

/** Ist „a b“ ein bekanntes Wortpaar? */
export function isKnownPair(a: string | undefined, b: string | undefined): boolean {
  return a !== undefined && b !== undefined && pairs().has(a + ' ' + b);
}

/**
 * Wortpaare (Bigramme) als Entscheidungshilfe zwischen den Kandidaten eines Wortes.
 *
 * Die Paare stammen aus den persischen Sätzen von Mozilla Common Voice (CC0) und werden als
 * Indizes in die Wortliste des Wörterbuchs gespeichert (siehe scripts/build-pairs.mjs).
 */
import { DICTIONARY_WORDS } from './dictionaryData';
import { WORD_PAIRS } from './pairData';

let pairSet: Set<string> | null = null;

/** Alle bekannten Paare als „wort1 wort2“ (einmal aufgebaut, dann zwischengespeichert). */
function pairs(): Set<string> {
  if (pairSet) return pairSet;
  // dieselbe Indexierung wie im Build-Skript: Zeilen in Reihenfolge, Duplikate nur einmal
  const words: string[] = [];
  const seen = new Set<string>();
  for (const line of DICTIONARY_WORDS.split('\n')) {
    const w = line.trim();
    if (w && !seen.has(w)) {
      seen.add(w);
      words.push(w);
    }
  }
  pairSet = new Set();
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

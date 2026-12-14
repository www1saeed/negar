import { addWordPairs } from './pairs';

let loading: Promise<boolean> | undefined;

/**
 * Load the word pairs counted in the Leipzig Corpora Collection (CC BY 4.0, #37) and merge them
 * with the built-in Common Voice pairs. The web build puts them in a separate chunk, so they do not
 * delay startup; the standalone HTML and the extension inline them. Resolves to false if the pairs
 * do not match the dictionary. Conversions before the promise resolves use the built-in pairs only.
 */
export function loadLeipzigPairs(): Promise<boolean> {
  // Start inside a promise so that a failing import rejects instead of throwing.
  return loading ??= Promise.resolve().then(() => import('./leipzigPairData')).then((m) => addWordPairs({
    dictionary: m.LEIPZIG_PAIRS_DICTIONARY,
    count: m.LEIPZIG_PAIRS_COUNT,
    pairs: m.LEIPZIG_PAIRS,
  }));
}

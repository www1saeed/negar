import { LEIPZIG_PAIRS, LEIPZIG_PAIRS_COUNT, LEIPZIG_PAIRS_DICTIONARY } from './leipzigPairData';
import { addWordPairs } from './pairs';

/**
 * Add the Leipzig word pairs synchronously, for contexts that bundle them anyway: the extension
 * service worker (which cannot use dynamic import), the benchmark and build-time page rendering.
 * The app loads them with loadLeipzigPairs() instead.
 */
export function addLeipzigPairs(): boolean {
  return addWordPairs({ dictionary: LEIPZIG_PAIRS_DICTIONARY, count: LEIPZIG_PAIRS_COUNT, pairs: LEIPZIG_PAIRS });
}

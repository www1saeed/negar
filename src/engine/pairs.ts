import { dictionaryFingerprint, getDictionaryWords } from './dictionary';
import { WORD_PAIRS, WORD_PAIRS_COUNT, WORD_PAIRS_DICTIONARY } from './pairData';

let index: { words: Map<string, number>; ids: Uint32Array } | undefined;

/** Whether the generated pair IDs still point to the correct dictionary words. */
export function pairsMatchDictionary(): boolean {
  return dictionaryFingerprint([...new Set(getDictionaryWords())]) === WORD_PAIRS_DICTIONARY;
}

function buildIndex() {
  const words = [...new Set(getDictionaryWords())];
  if (dictionaryFingerprint(words) !== WORD_PAIRS_DICTIONARY) {
    return { words: new Map<string, number>(), ids: new Uint32Array() };
  }

  const ids = new Uint32Array(WORD_PAIRS_COUNT);
  const bytes = atob(WORD_PAIRS);
  let id = 0;
  let delta = 0;
  let shift = 0;
  let pos = 0;
  for (let i = 0; i < bytes.length; i++) {
    const byte = bytes.charCodeAt(i);
    delta += (byte & 127) * 2 ** shift;
    if (byte & 128) {
      shift += 7;
    } else {
      id += delta;
      ids[pos++] = id;
      delta = shift = 0;
    }
  }
  return { words: new Map(words.map((word, i) => [word, i])), ids };
}

/** Look up a directional word pair without allocating a joined string. */
export function isKnownPair(a: string | undefined, b: string | undefined): boolean {
  if (a === undefined || b === undefined) return false;
  const { words, ids } = index ??= buildIndex();
  const left = words.get(a);
  const right = words.get(b);
  if (left === undefined || right === undefined) return false;
  const target = left * words.size + right;
  let lo = 0;
  let hi = ids.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (ids[mid] < target) lo = mid + 1;
    else hi = mid;
  }
  return ids[lo] === target;
}
